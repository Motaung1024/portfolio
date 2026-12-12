const year = document.querySelector("#year");
year.textContent = new Date().getFullYear();

const finder = document.querySelector("#project-finder");
if (typeof finder.showModal === "function") {
  const opener = document.querySelector("#open-search");
  const search = document.querySelector("#project-search");
  const results = document.querySelector("#finder-results");
  const status = document.querySelector("#result-status");
  const word = /[a-z0-9]+/g;
  const commonWords = new Set(["a", "about", "do", "find", "for", "how", "i", "is", "me", "show", "the", "to", "what", "which"]);
  const projects = Array.from(document.querySelectorAll(".project[data-search]"), (card) => {
    const title = card.querySelector("h3").textContent;
    const category = card.querySelector(".category").textContent;
    const summary = card.querySelector(".project-summary").textContent;
    return { card, title, category, terms: `${title} ${category} ${summary} ${card.dataset.search}`.toLowerCase().match(word) };
  });

  function selectProject(event, card) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    finder.close();
    // Let the native anchor scroll before transferring keyboard focus to the card.
    requestAnimationFrame(() => card.focus({ preventScroll: true }));
  }

  function renderResults() {
    const query = search.value.toLowerCase().match(word) ?? [];
    const keywords = query.filter((term) => !commonWords.has(term));
    const terms = keywords.length ? keywords : query;
    const matches = projects.filter((project) => terms.every((term) => (
      project.terms.some((keyword) => term.length < 3 ? keyword === term : keyword.startsWith(term))
    )));

    results.replaceChildren();
    for (const { card, title, category } of matches) {
      const entry = document.createElement("li");
      const link = document.createElement("a");
      const label = document.createElement("small");
      link.href = `#${card.id}`;
      link.textContent = title;
      label.textContent = category;
      link.append(label);
      link.addEventListener("click", (event) => selectProject(event, card));
      entry.append(link);
      results.append(entry);
    }

    if (matches.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-result";
      empty.textContent = "No projects found.";
      results.append(empty);
    }
    status.textContent = `${matches.length} ${matches.length === 1 ? "project" : "projects"} found.`;
  }

  function openFinder() {
    if (finder.open) return;
    search.value = "";
    renderResults();
    finder.showModal();
    search.focus();
  }

  opener.hidden = false;
  if (/Mac|iPhone|iPad/.test(navigator.platform)) {
    document.querySelector("#shortcut-key").textContent = "⌘";
  }
  opener.addEventListener("click", openFinder);
  search.addEventListener("input", renderResults);

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openFinder();
    }
  });

  finder.addEventListener("keydown", (event) => {
    if (!["ArrowUp", "ArrowDown", "Enter"].includes(event.key)) return;
    const links = Array.from(results.querySelectorAll("a"));
    const current = links.indexOf(document.activeElement);
    if (document.activeElement !== search && current === -1) return;
    if (event.key === "Enter") {
      if (document.activeElement === search && links.length) {
        event.preventDefault();
        links[0].click();
      }
      return;
    }
    event.preventDefault();
    const next = event.key === "ArrowDown" ? current + 1 : current - 1;
    (links[next] ?? search).focus();
  });
}
