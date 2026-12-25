// 책장 데이터(data/shelf.json)에 GitHub 공개 레포 목록을 합친다. js/shelf.js 가 사이트를 열 때마다 부른다.
//   - LIVE 가 없는 책은 레포의 Website 주소로 채운다
//   - 요약이 빈 책은 레포 설명으로 채운다
//   - 레포의 마지막 push 달을 updated 에 적는다
//   - 책장에 없는 공개 레포는 마지막 칸 끝에 새 책으로 추가한다(auto: true)
// auto 가 붙은 책은 레포 내용을 그대로 따라간다. 손으로 다듬은 책은 auto 를 빼서 덮어쓰지 않게 한다.
// 비공개 레포는 예약 작업(scripts/sync-shelf.mjs)이 골라서 넘긴 것만 쓴다. CODE 링크 대신 repo 에 이름을 적는다.
// 책을 지우거나 순서를 바꾸지 않는다.

export const GH_USER = "AwesomeYelim";
// 책으로 만들지 않을 레포
const EXCLUDE = ["awesomeyelim", "study"];
// 마지막 칸에 넣는 최대 권수. 책장 폭에서 제목이 읽히는 한계다
const ROW_MAX = 18;
// 주 언어가 이 중 하나면 새 책을 CORE 로, 아니면 UI 로 넣는다
const CORE_LANGS = ["Go", "Python", "Rust", "Java", "Kotlin", "C", "C++", "C#"];

// CODE 주소에서 레포 이름을 뽑는다. whole 은 레포 안의 폴더가 아니라 레포 전체를 가리킬 때 true
function repoOf(code) {
  let u;
  try {
    u = new URL(code);
  } catch {
    return null;
  }
  const parts = u.pathname.split("/").filter(Boolean);
  if (u.hostname !== "github.com" || parts.length < 2 || parts[0].toLowerCase() !== GH_USER.toLowerCase()) return null;
  return { name: parts[1].toLowerCase(), whole: parts.length === 2 };
}

// "2026-12-25T01:02:03Z" -> "2026.12"
function month(iso) {
  return typeof iso === "string" && iso.length >= 7 ? `${iso.slice(0, 4)}.${iso.slice(5, 7)}` : "";
}

// http(s) 주소만 링크로 쓴다
function liveUrl(homepage) {
  const s = String(homepage || "").trim();
  try {
    return ["http:", "https:"].includes(new URL(s).protocol) ? s : "";
  } catch {
    return "";
  }
}

// 책이 어느 레포의 것인지
function bookRepo(book) {
  return book.repo ? { name: book.repo.toLowerCase(), whole: true } : repoOf(book.links && book.links.code);
}

function newBook(repo) {
  const desc = String(repo.description || "").trim();
  const live = liveUrl(repo.homepage);
  const code = repo.private ? {} : { code: `https://github.com/${GH_USER}/${repo.name}` };
  const created = month(repo.created_at);
  const book = {
    id: repo.name.toLowerCase().split("_").join("-"),
    title: repo.name.toUpperCase().split("_").join(" "),
    year: Number(created.slice(0, 4)) || new Date().getUTCFullYear(),
    period: created,
    era: CORE_LANGS.includes(repo.language) ? "core" : "ui",
    stack: repo.language ? [repo.language] : [],
    summary: { ko: desc, en: desc },
    points: { ko: [], en: [] },
    links: live ? { live, ...code } : code,
  };
  if (repo.private) book.repo = repo.name;
  const pushed = month(repo.pushed_at);
  if (pushed) book.updated = pushed;
  book.auto = true;
  return book;
}

// 새 책의 해가 칸 이름보다 나중이면 칸 이름을 늘린다. "2025–26" -> "2025–27"
function stretch(label, year) {
  const [from, to = from.slice(-2)] = String(label).split("–");
  return year % 100 > Number(to) ? `${from}–${String(year).slice(-2)}` : label;
}

// data 를 직접 고치고, 바뀐 내용과 넣지 못한 레포를 글로 돌려준다
export function mergeRepos(data, listed, chosen = []) {
  // listed 에 섞인 비공개 레포는 쓰지 않는다. 비공개는 chosen 으로 따로 받은 것만 쓴다
  const repos = [...listed.filter((r) => r && r.private === false), ...chosen].filter((r) => r && typeof r.name === "string");
  const byName = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  const onShelf = new Set();
  const log = [];
  const skipped = [];

  for (const shelf of data.shelves) {
    for (const book of shelf.books || []) {
      const ref = bookRepo(book);
      if (!ref) continue;
      onShelf.add(ref.name);
      const repo = byName.get(ref.name);
      // 레포 안의 한 폴더를 가리키는 책에는 레포 정보를 옮기지 않는다
      if (!repo || !ref.whole) continue;

      if (book.auto) {
        const was = JSON.stringify(book);
        Object.assign(book, newBook(repo));
        if (JSON.stringify(book) !== was) log.push(`${book.title}: 레포 내용으로 갱신`);
        continue;
      }
      const live = liveUrl(repo.homepage);
      if (!book.links.live && live) {
        book.links = { live, ...book.links };
        log.push(`${book.title}: LIVE ${live}`);
      }
      const desc = String(repo.description || "").trim();
      const summary = book.summary || {};
      if (!summary.ko && !summary.en && desc) {
        book.summary = { ko: desc, en: desc };
        log.push(`${book.title}: 요약 "${desc}"`);
      }
      const pushed = month(repo.pushed_at);
      if (pushed && book.updated !== pushed) {
        log.push(`${book.title}: updated ${book.updated || "없음"} -> ${pushed}`);
        book.updated = pushed;
      }
    }
  }

  const last = data.shelves[data.shelves.length - 1];
  if (!Array.isArray(last.books)) last.books = [];
  const ids = new Set(data.shelves.flatMap((s) => (s.books || []).map((b) => b.id)));
  const fresh = repos
    .filter((r) => !r.fork && !r.archived && !onShelf.has(r.name.toLowerCase()) && !EXCLUDE.includes(r.name.toLowerCase()))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  for (const repo of fresh) {
    const book = newBook(repo);
    if (ids.has(book.id)) {
      skipped.push(`${repo.name}: 같은 id 의 책이 이미 있다`);
    } else if (last.books.length >= ROW_MAX) {
      skipped.push(`${repo.name}: 마지막 칸이 가득 찼다 (${ROW_MAX}권)`);
    } else {
      last.books.push(book);
      last.label = stretch(last.label, book.year);
      ids.add(book.id);
      log.push(`새 책 ${book.title} (${book.links.code || "비공개"})`);
    }
  }
  return { log, skipped };
}
