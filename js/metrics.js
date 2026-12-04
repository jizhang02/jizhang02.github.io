(() => {
    const endpoint = document.currentScript.dataset.metricsEndpoint.replace(/\/$/, "");
    const number = new Intl.NumberFormat(document.documentElement.lang);
    const articlePath = (href) => new URL(href, window.location.origin).pathname;

    async function request(path, method = "GET", data) {
        const options = { method, signal: AbortSignal.timeout(8000) };
        if (data) {
            options.headers = { "Content-Type": "application/json" };
            options.body = JSON.stringify(data);
        }
        const response = await fetch(endpoint + path, options);
        if (!response.ok) {
            throw new Error("Metrics request failed");
        }
        return response.json();
    }

    async function initIndex(index) {
        const collection = index.querySelector(".post-collection");
        const cards = [...collection.children];
        const toolbar = index.querySelector(".post-toolbar");
        const layoutButtons = [...toolbar.querySelectorAll("[data-layout]")];
        const sort = toolbar.querySelector(".post-sort");
        const mostRead = sort.querySelector('[value="views"]');
        const status = index.querySelector(".post-index-status");
        let views = new Map();
        const paths = new Map(cards.map((card) => [card, articlePath(card.dataset.post)]));

        function setLayout(layout) {
            collection.dataset.layout = layout;
            for (const button of layoutButtons) {
                button.setAttribute("aria-pressed", String(button.dataset.layout === layout));
            }
        }

        function sortCards() {
            const compareDate = (first, second) => Number(second.dataset.updated) - Number(first.dataset.updated);
            cards.sort((first, second) => {
                const byViews = mostRead.checked && !mostRead.disabled
                    ? (views.get(paths.get(second)) ?? 0) - (views.get(paths.get(first)) ?? 0)
                    : 0;
                return byViews || compareDate(first, second);
            });
            collection.append(...cards);
        }

        try {
            if (localStorage.getItem("jing-blog:post-layout") === "list") {
                setLayout("list");
            }
        } catch {
            // The grid remains visible when storage is disabled.
        }
        for (const button of layoutButtons) {
            button.addEventListener("click", () => {
                setLayout(button.dataset.layout);
                try {
                    localStorage.setItem("jing-blog:post-layout", button.dataset.layout);
                } catch {
                    // The view still switches when storage is disabled.
                }
            });
        }

        sortCards();
        sort.addEventListener("change", sortCards);
        toolbar.hidden = false;
        function showUnavailable() {
            status.textContent = "Reading statistics are unavailable.";
            status.hidden = false;
        }
        if (!endpoint) {
            showUnavailable();
            return;
        }

        try {
            const data = await request("/stats");
            views = new Map(data.articles.map((article) => [article.path, article.views]));
            mostRead.disabled = false;
            if (mostRead.checked) {
                sortCards();
            }
        } catch {
            showUnavailable();
        }
    }

    async function initArticle(element) {
        const button = element.querySelector(".page-like");
        const icon = button.querySelector(".fa-heart");
        const reads = element.querySelector("[data-post-views]");
        const likes = element.querySelector("[data-post-likes]");
        const status = element.querySelector(".metrics-status");
        let liked = false;
        const path = articlePath(element.dataset.articleMetrics);

        function showStatus(message) {
            status.textContent = message;
            status.hidden = !message;
        }

        function render(stats) {
            reads.textContent = number.format(stats.views);
            likes.textContent = number.format(stats.likes);
            liked = stats.liked;
            button.setAttribute("aria-pressed", String(liked));
            button.setAttribute("aria-label", `Like, ${number.format(stats.likes)} likes`);
            icon.classList.toggle("fas", liked);
            icon.classList.toggle("far", !liked);
        }

        if (!endpoint) {
            showStatus("Engagement statistics are unavailable.");
            return;
        }

        let visitor;
        try {
            const key = "jing-blog:visitor";
            visitor = localStorage.getItem(key) || crypto.randomUUID();
            localStorage.setItem(key, visitor);
            render(await request("/article", "POST", { path, visitor, read: true }));
        } catch {
            showStatus("Engagement statistics are unavailable.");
            return;
        }

        button.disabled = false;
        button.addEventListener("click", async () => {
            button.disabled = true;
            try {
                render(await request("/like", "PUT", { path, visitor, liked: !liked }));
                showStatus("");
            } catch {
                showStatus("Could not save your like. Try again.");
            } finally {
                button.disabled = false;
            }
        });
    }

    const index = document.querySelector(".post-index");
    const article = document.querySelector("[data-article-metrics]");
    if (index) {
        initIndex(index);
    }
    if (article) {
        initArticle(article);
    }
})();
