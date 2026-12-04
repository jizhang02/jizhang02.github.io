from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import parse_qs, unquote, urljoin, urlsplit

SITE_ORIGIN = "https://jizhang02.github.io"
BACKGROUND_URL = re.compile(r"url\(['\"]?([^'\")]+)")


class SitePage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_navigation = False
        self.local_references = []
        self.canonical = None
        self.share_urls = []
        self.other_shares = {}
        self.has_post_heading = False
        self.has_comment_widget = False

    def handle_starttag(self, tag, raw_attributes):
        attrs = dict(raw_attributes)
        classes = (attrs.get("class") or "").split()
        if "post-heading" in classes:
            self.has_post_heading = True
        if attrs.get("id") in {"disqus_thread", "cloud-tie-wrapper"}:
            self.has_comment_widget = True
        if tag == "nav":
            self.in_navigation = "navbar-custom" in classes
        if tag in {"img", "script", "iframe", "source"} and attrs.get("src"):
            self.local_references.append(attrs["src"])
        if tag == "link" and attrs.get("href"):
            if attrs.get("rel") == "canonical":
                self.canonical = attrs["href"]
            elif attrs.get("rel") in {"stylesheet", "icon", "manifest"}:
                self.local_references.append(attrs["href"])
        if tag == "a" and attrs.get("href"):
            if self.in_navigation:
                self.local_references.append(attrs["href"])
            if "page-share" in classes:
                self.share_urls.append(attrs["href"])
            if attrs.get("data-share-channel"):
                self.other_shares[attrs["data-share-channel"]] = attrs["href"]
        if tag == "button" and attrs.get("data-copy-link"):
            self.other_shares["copy"] = attrs["data-copy-link"]
        self.local_references.extend(BACKGROUND_URL.findall(attrs.get("style") or ""))

    def handle_endtag(self, tag):
        if tag == "nav":
            self.in_navigation = False


def main(directory):
    root = Path(directory).resolve()
    required_pages = ("index.html", "about/index.html", "music/index.html", "tags/index.html", "404.html")
    errors = [f"Missing page: {page}" for page in required_pages if not (root / page).is_file()]
    for obsolete in ("course/index.html", "course.html"):
        if (root / obsolete).exists():
            errors.append(f"Unexpected placeholder page: {obsolete}")

    for page in root.rglob("*.html"):
        relative = page.relative_to(root).as_posix()
        parsed = SitePage()
        parsed.feed(page.read_text(encoding="utf-8"))
        if parsed.has_comment_widget:
            errors.append(f"{relative}: unexpected comment widget")
        if parsed.has_post_heading or relative in {"about/index.html", "music/index.html"}:
            if len(parsed.share_urls) != 1:
                errors.append(f"{relative}: expected one LinkedIn share link")
            x = urlsplit(parsed.other_shares.get("x", ""))
            email = urlsplit(parsed.other_shares.get("email", ""))
            if (x.scheme, x.netloc, x.path) != ("https", "twitter.com", "/intent/tweet") or (
                parse_qs(x.query).get("url") != [parsed.canonical]
            ):
                errors.append(f"{relative}: X link does not share the canonical page")
            if email.scheme != "mailto" or parse_qs(email.query).get("body") != [parsed.canonical]:
                errors.append(f"{relative}: email link does not include the canonical page")
            if parsed.other_shares.get("copy") != parsed.canonical:
                errors.append(f"{relative}: copy button does not use the canonical page")
        for ref in parsed.local_references:
            url = urlsplit(urljoin(f"{SITE_ORIGIN}/{relative}", ref))
            if url.scheme not in {"http", "https"} or url.netloc != urlsplit(SITE_ORIGIN).netloc:
                continue
            target = root / unquote(url.path.lstrip("/"))
            if not target.resolve().is_relative_to(root) or not (
                target.is_file() or (target / "index.html").is_file()
            ):
                errors.append(f"{relative}: missing local target {ref}")
        for share in parsed.share_urls:
            url = urlsplit(share)
            shared_urls = parse_qs(url.query).get("url")
            if (
                (url.scheme, url.netloc, url.path)
                != ("https", "www.linkedin.com", "/sharing/share-offsite/")
                or not parsed.canonical
                or shared_urls != [parsed.canonical]
            ):
                errors.append(f"{relative}: LinkedIn link does not share the canonical page")

    if errors:
        raise SystemExit("\n".join(errors))
    print("Checked generated pages, navigation, local assets, and all share links.")


if __name__ == "__main__":
    main(sys.argv[1])
