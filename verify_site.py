from html.parser import HTMLParser
import json
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit


SITE_DIR = Path(__file__).resolve().parent / "site"
EXPECTED_HTML_PAGES = 18
BUSINESS_EMAIL = "zxc1316@naver.com"
BUSINESS_REGISTRATION_NUMBER = "860-19-02571"
MAIL_ORDER_REPORT_NUMBER = "2026-서울금천-1899"
INSTAGRAM_URL = "https://www.instagram.com/haruhankan.official/"
OLD_EMAILS = ("ygham82@gmail.com", "ygham82%40gmail.com")


# Pages moved to the studio. Check the live page contract separately in the
# studio browser tests, and test all three transfer mechanisms here.
REDIRECTS = {
    "index.html": "/",
    "landing-page-service.html": "/studio/web/",
    "logo-design-service.html": "/studio/branding/",
    "logo-samples.html": "/studio/logos/",
    "landing-sample.html": "/studio/portfolio/morrow-room/",
    "landing-sample-2.html": "/studio/portfolio/cloud-bakery/",
    "landing-sample-3.html": "/studio/portfolio/axis-growth/",
    "cardpilot-landing.html": "/studio/cardpilot/",
    "system-development.html": "/systems/",
    "system-consultation.html": "/systems/inquiry/",
    "terms.html": "/studio/terms/",
    "privacy.html": "/studio/privacy/",
}


class ReferenceParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.references: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for name, value in attrs:
            if name in {"href", "src"} and value:
                self.references.append(value)


def local_target(page: Path, reference: str) -> Path | None:
    parsed = urlsplit(reference)
    if parsed.scheme or parsed.netloc or not parsed.path:
        return None

    path = unquote(parsed.path)
    target = SITE_DIR / path.lstrip("/") if path.startswith("/") else page.parent / path
    resolved = target.resolve()
    resolved.relative_to(SITE_DIR.resolve())
    return resolved / "index.html" if resolved.is_dir() else resolved


def verify() -> None:
    html_pages = sorted(SITE_DIR.glob("*.html"))
    assert len(html_pages) == EXPECTED_HTML_PAGES, (
        f"Expected {EXPECTED_HTML_PAGES} HTML pages, found {len(html_pages)}"
    )

    assert REDIRECTS.keys() <= {page.name for page in html_pages}
    combined_html = ""
    for page in html_pages:
        html = page.read_text(encoding="utf-8")
        for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
            schema = json.loads(block)
            assert schema.get("@context") == "https://schema.org", page.name
            if "@graph" in schema:
                nodes = schema["@graph"]
                ids = [node["@id"] for node in nodes]
                assert len(ids) == len(set(ids)), f"Duplicate schema identifiers: {page.name}"
                webpage = next(node for node in nodes if "WebPage" in (node["@type"] if isinstance(node["@type"], list) else [node["@type"]]))
                canonical = re.search(r'<link rel="canonical" href="([^"]+)"', html)[1]
                assert webpage["url"] == canonical, page.name
                for node in nodes:
                    if node["@type"] == "Service":
                        assert node["provider"]["@id"] in ids, page.name
                        if "offers" not in node:
                            assert page.name == "system-development.html", page.name
                            continue
                        offers = node["offers"]["offers"]
                        prices = [int(offer["price"]) for offer in offers]
                        assert min(prices) == int(node["offers"]["lowPrice"]), page.name
                        assert max(prices) == int(node["offers"]["highPrice"]), page.name
                        assert len(offers) == int(node["offers"]["offerCount"]), page.name
                        for offer in offers:
                            assert offer["priceCurrency"] == "KRW", page.name
                            assert format(int(offer["price"]), ",") in html, page.name
                            assert offer["url"] == canonical + "#pricing", page.name
                            assert offer["itemOffered"]["@id"] == node["@id"], page.name
        combined_html += html
        if page.name in REDIRECTS:
            target = 'https://tigerlab82.onrender.com' + REDIRECTS[page.name]
            assert f'<link rel="canonical" href="{target}">' in html, page.name
            assert f'<a href="{target}">' in html, page.name
            assert f'<meta http-equiv="refresh" content="1;url={target}">' in html, page.name
            assert '<script src="/inquiry-redirect.js"></script>' in html, page.name
        assert '<link rel="stylesheet" href="./typography.css"' in html, (
            f"Korean typography stylesheet is missing in {page.name}"
        )
        parser = ReferenceParser()
        parser.feed(html)
        for reference in parser.references:
            target = local_target(page, reference)
            if target is not None:
                assert target.is_file(), f"Broken local reference in {page.name}: {reference}"

    assert BUSINESS_EMAIL in combined_html, "Business contact email is missing"
    for page in html_pages:
        if page.name not in REDIRECTS and page.name != "inquiries.html":
            assert BUSINESS_REGISTRATION_NUMBER in page.read_text(encoding="utf-8"), (
                f"Business registration number is missing in {page.name}"
            )
            assert MAIL_ORDER_REPORT_NUMBER in page.read_text(encoding="utf-8"), (
                f"Mail-order report number is missing in {page.name}"
            )
    assert INSTAGRAM_URL in combined_html, "Official Instagram link is missing"
    typography_css = (SITE_DIR / "typography.css").read_text(encoding="utf-8")
    compact_css = "".join(typography_css.split())
    assert "word-break:keep-all" in compact_css
    assert "overflow-wrap:break-word" in compact_css
    assert not any(email in combined_html for email in OLD_EMAILS), (
        "Old personal contact email is still present"
    )
    inquiry_admin_html = (SITE_DIR / "inquiries.html").read_text(encoding="utf-8")
    assert 'noindex,nofollow,noarchive' in inquiry_admin_html, "Inquiry admin should not be indexed"
    assert "PUBLISHABLE_KEY" in inquiry_admin_html, "Inquiry admin sign-in setup is missing"
    assert "SUPABASE_SERVICE_ROLE_KEY" not in inquiry_admin_html, "Server-only key leaked into the public page"
    assert 'Disallow: /inquiries.html' in (SITE_DIR / "robots.txt").read_text(encoding="utf-8")


if __name__ == "__main__":
    verify()
    print("Static site verification passed.")
