const form = document.querySelector("#lookup-form");
const usernameInput = document.querySelector("#username-input");
const avatar = document.querySelector("#avatar");
const avatarFallback = document.querySelector("#avatar-fallback");
const profileHandle = document.querySelector("#profile-handle");
const profileName = document.querySelector("#profile-name");
const profileBio = document.querySelector("#profile-bio");
const profileLinks = document.querySelector("#profile-links");
const metricRepos = document.querySelector("#metric-repos");
const metricFollowers = document.querySelector("#metric-followers");
const metricFollowing = document.querySelector("#metric-following");
const metricStars = document.querySelector("#metric-stars");
const metricForks = document.querySelector("#metric-forks");
const metricLanguage = document.querySelector("#metric-language");
const snapshotTitle = document.querySelector("#snapshot-title");
const githubLink = document.querySelector("#github-link");
const repoGrid = document.querySelector("#repo-grid");
const languageBars = document.querySelector("#language-bars");
const activityList = document.querySelector("#activity-list");
const toast = document.querySelector("#toast");

const languageColors = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Python: "#3572a5",
  Java: "#b07219",
  "C#": "#178600",
  PHP: "#4f5d95",
  Go: "#00add8",
  Rust: "#dea584",
  Ruby: "#701516",
  Swift: "#f05138",
  Kotlin: "#a97bff",
  Dart: "#00b4ab",
  Vue: "#41b883",
  Shell: "#89e051",
};

const defaultUser = "robikujei";
const defaultDisplayName = "Rovic Jay Cueme";
let repositories = [];
let activeFilter = "all";
let toastTimer;

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const username = parseGitHubUsername(usernameInput.value);
  if (!username) {
    showToast("Enter a GitHub username.");
    usernameInput.focus();
    return;
  }

  usernameInput.value = username;
  loadPortfolio(username);
});

document.querySelectorAll(".segment").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".segment").forEach((segment) => {
      segment.classList.toggle("active", segment === button);
    });
    renderRepos();
  });
});

const requestedUser = parseGitHubUsername(new URLSearchParams(window.location.search).get("user"));
const initialUser = requestedUser || defaultUser;
usernameInput.value = initialUser;
loadPortfolio(initialUser);

async function loadPortfolio(username) {
  setLoading(username);

  try {
    const [profile, repoData, activity] = await Promise.all([
      fetchGitHub(`https://api.github.com/users/${encodeURIComponent(username)}`),
      fetchGitHub(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`),
      fetchGitHub(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=10`),
    ]);

    repositories = repoData
      .filter((repo) => !repo.archived)
      .sort((a, b) => repoScore(b) - repoScore(a))
      .slice(0, 12);

    renderProfile(profile);
    renderStats(profile, repositories);
    renderRepos();
    renderLanguages(repositories);
    renderActivity(activity);
    updateUrl(username);
  } catch (error) {
    renderError(username, error);
  }
}

async function fetchGitHub(url) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
    },
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("That GitHub user was not found.");
    }
    if (response.status === 403) {
      throw new Error("GitHub rate limit reached. Try again later.");
    }
    throw new Error("GitHub could not load that profile right now.");
  }

  return response.json();
}

function setLoading(username) {
  snapshotTitle.textContent = `Loading @${username}`;
  repoGrid.innerHTML = `<article class="empty-state"><h3>Fetching repositories</h3><p>Reading public GitHub data for @${escapeHtml(username)}.</p></article>`;
  languageBars.innerHTML = "";
  activityList.innerHTML = "";
}

function renderProfile(profile) {
  const displayName = getDisplayName(profile);
  document.title = `${displayName} - GitHub Portfolio`;
  profileHandle.textContent = `@${profile.login}`;
  profileName.textContent = displayName;
  profileBio.textContent = profile.bio || "Public repositories, project signals, and recent GitHub activity.";

  avatar.src = profile.avatar_url;
  avatar.alt = `${displayName} GitHub avatar`;
  avatar.classList.add("is-visible");
  avatarFallback.classList.add("is-hidden");

  const links = [
    profile.location && linkMarkup("M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z", profile.location),
    profile.company && linkMarkup("M3 21V7l6-4 6 4v14h-4v-6H7v6H3Zm4-8h4V8.1L9 6.8 7 8.1V13Zm10 8V9h4v12h-4Z", profile.company),
    profile.blog && linkMarkup("M4 5h16v14H4V5Zm2 2v10h12V7H6Zm2 2h8v2H8V9Zm0 4h5v2H8v-2Z", cleanUrl(profile.blog), normalizeUrl(profile.blog)),
    profile.twitter_username && linkMarkup("M5 5h14v14H5V5Zm3.2 3 3.1 4.1L8 16h2.1l2.1-2.5 1.9 2.5H16l-3-4 3.2-4h-2.1l-2 2.5L10.1 8H8.2Z", `@${profile.twitter_username}`, `https://twitter.com/${profile.twitter_username}`),
  ].filter(Boolean);

  profileLinks.innerHTML = links.length
    ? links.join("")
    : `<span class="profile-link"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 4h16v16H4V4Zm2 2v12h12V6H6Z"/></svg><span>Profile details are private</span></span>`;

  githubLink.href = profile.html_url;
  githubLink.classList.remove("disabled");
  snapshotTitle.textContent = `${displayName}'s public work`;
}

function getDisplayName(profile) {
  if (profile.login === defaultUser) {
    return profile.name || defaultDisplayName;
  }

  return profile.name || profile.login;
}

function renderStats(profile, repos) {
  const starCount = repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  const forkCount = repos.reduce((sum, repo) => sum + repo.forks_count, 0);
  const topLanguage = getTopLanguage(repos);

  metricRepos.textContent = formatNumber(profile.public_repos);
  metricFollowers.textContent = formatNumber(profile.followers);
  metricFollowing.textContent = formatNumber(profile.following);
  metricStars.textContent = formatNumber(starCount);
  metricForks.textContent = formatNumber(forkCount);
  metricLanguage.textContent = topLanguage || "--";
}

function renderRepos() {
  const visibleRepos = repositories.filter((repo) => {
    if (activeFilter === "source") return !repo.fork;
    if (activeFilter === "forks") return repo.fork;
    return true;
  });

  if (!visibleRepos.length) {
    repoGrid.innerHTML = `<article class="empty-state"><h3>No repositories in this view</h3><p>Switch filters or try another public GitHub profile.</p></article>`;
    return;
  }

  repoGrid.innerHTML = visibleRepos
    .map((repo) => {
      const language = repo.language || "Mixed";
      return `
        <a class="repo-card" href="${escapeAttribute(repo.html_url)}" target="_blank" rel="noreferrer">
          <div class="repo-title">
            <h3>${escapeHtml(repo.name)}</h3>
            <span class="repo-badge">${repo.fork ? "Fork" : "Source"}</span>
          </div>
          <p class="repo-description">${escapeHtml(repo.description || "No description yet.")}</p>
          <div class="repo-meta">
            <span><i class="language-dot" style="background: ${getLanguageColor(language)}"></i>${escapeHtml(language)}</span>
            <span>${formatNumber(repo.stargazers_count)} stars</span>
            <span>${formatNumber(repo.forks_count)} forks</span>
            <span>Updated ${formatRelativeDate(repo.updated_at)}</span>
          </div>
        </a>
      `;
    })
    .join("");
}

function renderLanguages(repos) {
  const counts = repos.reduce((acc, repo) => {
    if (!repo.language) return acc;
    acc[repo.language] = (acc[repo.language] || 0) + 1;
    return acc;
  }, {});

  const entries = Object.entries(counts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6);

  if (!entries.length) {
    languageBars.innerHTML = `<p class="repo-description">No language data available.</p>`;
    return;
  }

  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  languageBars.innerHTML = entries
    .map(([language, count]) => {
      const percent = Math.round((count / total) * 100);
      return `
        <div class="language-row">
          <div class="language-top">
            <span>${escapeHtml(language)}</span>
            <span>${percent}%</span>
          </div>
          <div class="language-meter">
            <span style="width: ${percent}%; background: ${getLanguageColor(language)}"></span>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderActivity(events) {
  const readableEvents = events
    .map((event) => {
      const repo = event.repo?.name || "GitHub";
      if (event.type === "PushEvent") {
        const commits = event.payload?.commits?.length || 1;
        return `Pushed ${commits} ${commits === 1 ? "commit" : "commits"} to <strong>${escapeHtml(repo)}</strong>`;
      }
      if (event.type === "CreateEvent") {
        return `Created ${escapeHtml(event.payload?.ref_type || "something")} in <strong>${escapeHtml(repo)}</strong>`;
      }
      if (event.type === "PullRequestEvent") {
        return `${capitalize(event.payload?.action || "updated")} a pull request in <strong>${escapeHtml(repo)}</strong>`;
      }
      if (event.type === "IssuesEvent") {
        return `${capitalize(event.payload?.action || "updated")} an issue in <strong>${escapeHtml(repo)}</strong>`;
      }
      if (event.type === "WatchEvent") {
        return `Starred <strong>${escapeHtml(repo)}</strong>`;
      }
      return `${event.type.replace("Event", "")} in <strong>${escapeHtml(repo)}</strong>`;
    })
    .slice(0, 6);

  activityList.innerHTML = readableEvents.length
    ? readableEvents.map((item) => `<li class="activity-item"><p>${item}</p></li>`).join("")
    : `<li class="activity-item"><p>No recent public activity returned by GitHub.</p></li>`;
}

function renderError(username, error) {
  snapshotTitle.textContent = "Could not load profile";
  repoGrid.innerHTML = `<article class="empty-state"><h3>${escapeHtml(error.message)}</h3><p>Check the username and try again. Public GitHub API limits may also apply.</p></article>`;
  languageBars.innerHTML = "";
  activityList.innerHTML = "";
  showToast(error.message || `Could not load @${username}.`);
}

function linkMarkup(path, label, href) {
  const content = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg><span>${escapeHtml(label)}</span>`;
  if (!href) {
    return `<span class="profile-link">${content}</span>`;
  }
  return `<a class="profile-link" href="${escapeAttribute(href)}" target="_blank" rel="noreferrer">${content}</a>`;
}

function getTopLanguage(repos) {
  const counts = repos.reduce((acc, repo) => {
    if (!repo.language) return acc;
    acc[repo.language] = (acc[repo.language] || 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts).sort(([, a], [, b]) => b - a)[0]?.[0];
}

function getLanguageColor(language) {
  return languageColors[language] || "#6f42c1";
}

function repoScore(repo) {
  const updatedAt = new Date(repo.updated_at).getTime() / 1000000000;
  return repo.stargazers_count * 5 + repo.forks_count * 3 + updatedAt;
}

function cleanUrl(url) {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

function normalizeUrl(url) {
  if (!url) return "";
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function parseGitHubUsername(value) {
  const text = String(value || "").trim();
  if (!text) return "";

  const withoutProtocol = text.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  const match = withoutProtocol.match(/^github\.com\/([^/?#]+)/i);
  return (match ? match[1] : withoutProtocol).replace(/^@/, "").replace(/\/$/, "");
}

function formatNumber(value) {
  return new Intl.NumberFormat("en", {
    notation: value >= 10000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value || 0);
}

function formatRelativeDate(dateValue) {
  const then = new Date(dateValue);
  const diff = then.getTime() - Date.now();
  const units = [
    ["year", 1000 * 60 * 60 * 24 * 365],
    ["month", 1000 * 60 * 60 * 24 * 30],
    ["day", 1000 * 60 * 60 * 24],
  ];

  for (const [unit, ms] of units) {
    const amount = Math.round(diff / ms);
    if (Math.abs(amount) >= 1) {
      return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(amount, unit);
    }
  }

  return "today";
}

function updateUrl(username) {
  const url = new URL(window.location.href);
  url.searchParams.set("user", username);
  window.history.replaceState({}, "", url);
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

function capitalize(value) {
  const text = String(value);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
