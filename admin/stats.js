(function () {
  "use strict";

  const form = document.getElementById("connect-form");
  const siteCodeInput = document.getElementById("site-code");
  const apiKeyInput = document.getElementById("api-key");
  const loadButton = document.getElementById("load-button");
  const status = document.getElementById("status");
  const dashboard = document.getElementById("dashboard");
  const periodSelect = document.getElementById("period");
  const tableContainer = document.getElementById("table-container");
  const totalVisits = document.getElementById("total-visits");
  const rangeLabel = document.getElementById("range-label");

  let activeSiteCode = "";
  let activeApiKey = "";
  let posts = [];
  let postsLoaded = false;

  const numberFormat = new Intl.NumberFormat("ko-KR");

  function setStatus(message, kind) {
    status.textContent = message;
    status.dataset.kind = kind || "info";
  }

  function normalizedPath(path) {
    try {
      return decodeURIComponent(new URL(path, window.location.origin).pathname);
    } catch (_) {
      return path;
    }
  }

  function apiBase(siteCode) {
    return "https://" + siteCode + ".goatcounter.com/api/v0";
  }

  function authHeader(apiKey) {
    return "Basic " + window.btoa(":" + apiKey);
  }

  async function requestJson(url) {
    let response;
    try {
      response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: authHeader(activeApiKey)
        },
        credentials: "omit",
        cache: "no-store"
      });
    } catch (_) {
      throw new Error("GoatCounter API에 연결하지 못했습니다. 사이트 코드를 확인하고 브라우저 네트워크 연결을 확인해 주세요.");
    }

    if (response.status === 401) {
      throw new Error("API 키가 올바르지 않습니다. GoatCounter에서 만든 통계 API 키인지 확인해 주세요.");
    }
    if (response.status === 403) {
      throw new Error("이 API 키에는 통계 읽기 권한이 없거나 사이트 접근 권한이 없습니다.");
    }
    if (response.status === 404) {
      throw new Error("사이트 코드를 찾을 수 없습니다. GoatCounter 사이트 코드를 확인해 주세요.");
    }
    if (!response.ok) {
      throw new Error("GoatCounter API 요청이 실패했습니다. HTTP " + response.status);
    }

    return response.json();
  }

  function rangeFor(period) {
    const now = new Date();
    const end = new Date(now);
    end.setUTCMinutes(0, 0, 0);

    let start;
    if (period === "all") {
      start = new Date("2000-01-01T00:00:00.000Z");
    } else {
      start = new Date(now.getTime() - Number(period) * 24 * 60 * 60 * 1000);
      start.setUTCMinutes(0, 0, 0);
    }
    return { start: start.toISOString(), end: end.toISOString() };
  }

  function queryUrl(path, params) {
    return apiBase(activeSiteCode) + path + "?" + params.toString();
  }

  async function loadTotal(range) {
    const params = new URLSearchParams({ start: range.start, end: range.end });
    const data = await requestJson(queryUrl("/stats/total", params));
    if (!Number.isFinite(data.total)) {
      throw new Error("전체 방문수 응답 형식을 확인할 수 없습니다.");
    }
    return data.total;
  }

  async function loadPathHits(range) {
    const found = [];
    const excludedIds = [];
    const maxPages = 30;

    for (let page = 0; page < maxPages; page += 1) {
      const params = new URLSearchParams({
        start: range.start,
        end: range.end,
        limit: "100",
        group: "day"
      });
      if (excludedIds.length > 0) {
        params.set("exclude_paths", excludedIds.join(","));
      }

      const data = await requestJson(queryUrl("/stats/hits", params));
      const hits = Array.isArray(data.hits) ? data.hits : [];
      found.push.apply(found, hits);
      excludedIds.push.apply(
        excludedIds,
        hits.map((hit) => String(hit.path_id)).filter((id) => id && !excludedIds.includes(id))
      );

      if (!data.more || hits.length === 0) {
        return { hits: found, truncated: false };
      }
    }
    return { hits: found, truncated: true };
  }

  function renderRows(periodHits) {
    const countsByPath = new Map();
    periodHits.forEach((hit) => {
      const path = normalizedPath(hit.path);
      countsByPath.set(path, (countsByPath.get(path) || 0) + (Number(hit.count) || 0));
    });

    const rows = posts.map((post) => ({
      title: post.title,
      path: post.path,
      visits: countsByPath.get(normalizedPath(post.path)) || 0
    }));
    rows.sort((a, b) => b.visits - a.visits || a.title.localeCompare(b.title, "ko"));

    if (rows.length === 0) {
      tableContainer.innerHTML = '<p class="empty">표시할 글이 없습니다.</p>';
      return;
    }

    const table = document.createElement("table");
    table.innerHTML =
      "<thead><tr><th scope=\"col\">글</th><th class=\"views\" scope=\"col\">방문수</th></tr></thead>";
    const tbody = document.createElement("tbody");
    rows.forEach((row) => {
      const tr = document.createElement("tr");
      const titleCell = document.createElement("td");
      const link = document.createElement("a");
      link.className = "post-link";
      link.href = row.path;
      link.textContent = row.title;
      const path = document.createElement("span");
      path.className = "path";
      path.textContent = row.path;
      titleCell.append(link, path);

      const viewsCell = document.createElement("td");
      viewsCell.className = "views";
      viewsCell.textContent = numberFormat.format(row.visits);
      tr.append(titleCell, viewsCell);
      tbody.append(tr);
    });
    table.append(tbody);
    tableContainer.replaceChildren(table);
  }

  function selectedRangeLabel(period) {
    if (period === "all") return "누적";
    return "최근 " + period + "일";
  }

  async function refresh() {
    if (!activeSiteCode || !activeApiKey) return;
    loadButton.disabled = true;
    periodSelect.disabled = true;
    setStatus("방문 통계를 불러오고 있습니다.");

    try {
      const range = rangeFor(periodSelect.value);
      const [total, hitResult] = await Promise.all([
        loadTotal(range),
        loadPathHits(range)
      ]);
      totalVisits.textContent = numberFormat.format(total);
      rangeLabel.textContent = selectedRangeLabel(periodSelect.value);
      renderRows(hitResult.hits);
      dashboard.hidden = false;
      setStatus(
        hitResult.truncated
          ? "표시 가능한 경로 수 제한에 도달했습니다. 글 목록은 방문수 상위 결과 일부일 수 있습니다."
          : "통계를 불러왔습니다.",
        "success"
      );
    } catch (error) {
      dashboard.hidden = true;
      setStatus(error.message || "통계를 불러오지 못했습니다.", "error");
    } finally {
      loadButton.disabled = false;
      periodSelect.disabled = false;
    }
  }

  async function loadPosts() {
    const response = await fetch("./post-paths.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("블로그 글 목록을 읽지 못했습니다.");
    }
    const data = await response.json();
    posts = Array.isArray(data) ? data : [];
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!postsLoaded) {
      setStatus("블로그 글 목록을 아직 불러오지 못했습니다. 페이지를 새로고침해 주세요.", "error");
      return;
    }
    const siteCode = siteCodeInput.value.trim();
    const apiKey = apiKeyInput.value.trim();
    if (!/^[a-z0-9-]+$/i.test(siteCode)) {
      setStatus("사이트 코드는 영문자, 숫자, 하이픈으로 입력해 주세요.", "error");
      return;
    }
    if (!apiKey) {
      setStatus("GoatCounter 통계 API 키를 입력해 주세요.", "error");
      return;
    }

    activeSiteCode = siteCode;
    activeApiKey = apiKey;
    apiKeyInput.value = "";
    await refresh();
  });

  periodSelect.addEventListener("change", refresh);

  loadPosts().then(() => {
    postsLoaded = true;
    loadButton.disabled = false;
  }).catch((error) => {
    setStatus(error.message || "블로그 글 목록을 읽지 못했습니다.", "error");
  });
})();
