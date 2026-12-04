/*!
 * Clean Blog v1.0.0 (http://startbootstrap.com)
 * Copyright 2015 Start Bootstrap
 * Licensed under Apache 2.0 (https://github.com/IronSummitMedia/startbootstrap/blob/gh-pages/LICENSE)
 */

 /*!
 * Hux Blog v1.6.0 (http://startbootstrap.com)
 * Copyright 2016 @huxpro
 * Licensed under Apache 2.0 
 */

const navbar = document.querySelector(".navbar-custom");
const navToggle = navbar.querySelector(".navbar-toggle");
const navMenu = document.getElementById("huxblog_navbar");

function setMenuOpen(open) {
    navMenu.classList.toggle("in", open);
    navToggle.setAttribute("aria-expanded", String(open));
}

navToggle.addEventListener("click", () => {
    setMenuOpen(!navMenu.classList.contains("in"));
});
document.addEventListener("click", (event) => {
    if (!navbar.contains(event.target) || navMenu.contains(event.target)) {
        setMenuOpen(false);
    }
});
navbar.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navMenu.classList.contains("in")) {
        setMenuOpen(false);
        navToggle.focus();
    }
});

const catalog = document.querySelector(".side-catalog");
const desktop = window.matchMedia("(min-width: 1200px)");
let previousTop = window.scrollY;

function updateScrollUI() {
    const currentTop = window.scrollY;
    if (!desktop.matches || currentTop <= navbar.offsetHeight) {
        navbar.classList.remove("is-visible", "is-fixed");
    } else {
        const scrollingUp = currentTop < previousTop;
        navbar.classList.add("is-fixed");
        navbar.classList.toggle("is-visible", scrollingUp);
    }
    if (catalog) {
        const banner = document.querySelector(".intro-header");
        catalog.classList.toggle("fixed", desktop.matches && banner.getBoundingClientRect().bottom < 0);
    }
    previousTop = currentTop;
}

window.addEventListener("scroll", updateScrollUI, { passive: true });
desktop.addEventListener("change", updateScrollUI);
updateScrollUI();

for (const table of document.querySelectorAll(".post-container table")) {
    table.classList.add("table");
    if (!table.closest(".table-responsive, .notes-index")) {
        const wrapper = document.createElement("div");
        wrapper.className = "table-responsive";
        table.before(wrapper);
        wrapper.append(table);
    }
}

for (const video of document.querySelectorAll('.post-container iframe[src*="youtube.com"], .post-container iframe[src*="vimeo.com"]')) {
    if (!video.closest(".embed-responsive")) {
        const wrapper = document.createElement("div");
        wrapper.className = "embed-responsive embed-responsive-16by9";
        video.before(wrapper);
        wrapper.append(video);
    }
    video.classList.add("embed-responsive-item");
}

const headings = document.querySelectorAll(
    "article .post-container :is(h1, h2, h3, h4, h5, h6)[id]"
);
const catalogList = catalog?.querySelector(".catalog-body");
for (const heading of headings) {
    const text = heading.textContent.trim();
    const fragment = "#" + encodeURIComponent(heading.id);
    const permalink = document.createElement("a");
    permalink.href = fragment;
    permalink.className = "heading-link";
    permalink.textContent = "#";
    permalink.setAttribute("aria-label", "Link to " + text);
    heading.append(permalink);

    if (catalogList) {
        const item = document.createElement("li");
        const link = document.createElement("a");
        item.className = heading.tagName.toLowerCase() + "_nav";
        link.href = fragment;
        link.textContent = text;
        item.append(link);
        catalogList.append(item);
    }
}

if (catalogList) {
    const toggle = catalog.querySelector(".catalog-toggle");
    toggle.addEventListener("click", (event) => {
        event.preventDefault();
        const folded = catalog.classList.toggle("fold");
        toggle.setAttribute("aria-expanded", String(!folded));
    });
}

const tagLinks = [...document.querySelectorAll("#tag_cloud a[data-count]")];
if (tagLinks.length) {
    const counts = tagLinks.map((tag) => Number(tag.dataset.count));
    const minimum = Math.min(...counts);
    const range = Math.max(...counts) - minimum || 1;
    tagLinks.forEach((tag, index) => {
        const weight = (counts[index] - minimum) / range;
        const channels = [187, 187, 238].map((start, channel) =>
            Math.round(start + ([0, 133, 161][channel] - start) * weight)
        );
        tag.style.backgroundColor = "rgb(" + channels.join(", ") + ")";
    });
}

for (const copyButton of document.querySelectorAll("[data-copy-link]")) {
    copyButton.hidden = false;
    const status = copyButton.closest(".page-actions").querySelector(".share-status");
    copyButton.addEventListener("click", async () => {
        const url = copyButton.dataset.copyLink;
        try {
            await navigator.clipboard.writeText(url);
            status.textContent = "Link copied.";
            const menu = copyButton.closest("details");
            menu.open = false;
            menu.querySelector("summary").focus();
        } catch {
            window.prompt("Copy this link", url);
        }
    });
}
