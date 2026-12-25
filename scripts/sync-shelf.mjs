// 책장(data/shelf.json)을 GitHub 공개 레포 목록에 맞춰 갱신한다.
//   - LIVE 가 없는 책은 레포의 Website 주소로 채운다
//   - 요약이 빈 책은 레포 설명으로 채운다
//   - 레포의 마지막 push 달을 updated 에 적는다
//   - 책장에 없는 공개 레포는 마지막 칸 끝에 새 책으로 추가한다
// 이미 있는 값은 덮어쓰지 않고, 책을 지우거나 순서를 바꾸지 않는다.
//
// Env:
//   GH_USER        레포 주인 (기본 AwesomeYelim)
//   GITHUB_TOKEN   있으면 API 요청에 붙인다
//   SHELF_EXCLUDE  책장에 올리지 않을 레포 이름, 쉼표로 구분
//   DRY_RUN        1 이면 파일을 쓰지 않고 바뀔 내용만 출력한다
//   REPOS_JSON     API 대신 읽을 파일 경로 (로컬 확인용)

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const GH_USER = process.env.GH_USER || "AwesomeYelim";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";
const DRY_RUN = process.env.DRY_RUN === "1";
const EXCLUDE = (process.env.SHELF_EXCLUDE || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
// js/shelf.js 의 책 두께로는 한 칸에 11권까지 들어간다
const ROW_MAX = 11;
// 주 언어가 이 중 하나면 새 책을 CORE 로, 아니면 UI 로 넣는다
const CORE_LANGS = ["Go", "Python", "Rust", "Java", "Kotlin", "C", "C++", "C#"];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shelfPath = path.join(root, "data/shelf.json");

async function fetchRepos() {
  if (process.env.REPOS_JSON) return JSON.parse(await readFile(process.env.REPOS_JSON, "utf8"));
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "shelf-sync" };
  if (GITHUB_TOKEN) headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  const repos = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/users/${GH_USER}/repos?type=owner&per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const list = await res.json();
    if (!Array.isArray(list)) return list;
    repos.push(...list);
    if (list.length < 100) return repos;
  }
}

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

function newBook(repo) {
  const desc = String(repo.description || "").trim();
  const live = liveUrl(repo.homepage);
  const code = `https://github.com/${GH_USER}/${repo.name}`;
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
    links: live ? { live, code } : { code },
  };
  const pushed = month(repo.pushed_at);
  if (pushed) book.updated = pushed;
  return book;
}

async function main() {
  const before = await readFile(shelfPath, "utf8");
  const data = JSON.parse(before);
  if (!Array.isArray(data.shelves) || !data.shelves.length) throw new Error("data/shelf.json: shelves 가 없다");

  const listed = await fetchRepos();
  if (!Array.isArray(listed)) throw new Error("레포 목록이 배열이 아니다");
  // 비공개 레포는 목록에 들어와도 쓰지 않는다
  const repos = listed.filter((r) => r && typeof r.name === "string" && r.private === false);
  const byName = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
  const onShelf = new Set();
  const log = [];
  const skipped = [];

  for (const shelf of data.shelves) {
    for (const book of shelf.books || []) {
      const ref = repoOf(book.links && book.links.code);
      if (!ref) continue;
      onShelf.add(ref.name);
      const repo = byName.get(ref.name);
      // 레포 안의 한 폴더를 가리키는 책에는 레포 정보를 옮기지 않는다
      if (!repo || !ref.whole) continue;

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
      ids.add(book.id);
      log.push(`새 책 ${book.title} (${book.links.code})`);
    }
  }

  const after = JSON.stringify(data, null, 2) + "\n";
  console.log(`Sync shelf: 공개 레포 ${repos.length}개${DRY_RUN ? " (DRY_RUN)" : ""}`);
  for (const line of log) console.log(`  ${line}`);
  for (const line of skipped) console.log(`::warning::책장에 넣지 못함 - ${line}`);
  if (after === before) {
    console.log("\nDone: 바뀐 것 없음.");
    return;
  }
  if (!DRY_RUN) await writeFile(shelfPath, after);
  console.log(`\nDone: ${log.length}건 ${DRY_RUN ? "바뀔 예정 (쓰지 않음)" : "반영"}.`);
}

main().catch((e) => {
  console.error(`sync-shelf: ${e.message}`);
  process.exitCode = 1;
});
