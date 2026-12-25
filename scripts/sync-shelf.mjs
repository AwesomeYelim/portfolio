// 책장(data/shelf.json)을 GitHub 공개 레포 목록에 맞춰 갱신한다.
// 채우는 규칙은 js/shelf-merge.js 에 있고, 사이트도 열 때마다 같은 규칙을 쓴다.
//
// Env:
//   GITHUB_TOKEN   있으면 API 요청에 붙인다
//   SHELF_TOKEN    비공개 레포를 읽을 수 있는 읽기 전용 토큰. 없으면 공개 레포만 본다
//   DRY_RUN        1 이면 파일을 쓰지 않고 바뀔 내용만 출력한다
//   REPOS_JSON     API 대신 읽을 파일 경로 (로컬 확인용)

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GH_USER, mergeRepos } from "../js/shelf-merge.js";

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";
const SHELF_TOKEN = process.env.SHELF_TOKEN || "";
const DRY_RUN = process.env.DRY_RUN === "1";
// 비공개 레포는 About 의 Topics 에 이 이름을 단 것만 책으로 낸다
const TOPIC = "portfolio";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shelfPath = path.join(root, "data/shelf.json");

async function fetchAll(url, token) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "shelf-sync" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const repos = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${url}&per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const list = await res.json();
    if (!Array.isArray(list)) return list;
    repos.push(...list);
    if (list.length < 100) return repos;
  }
}

async function fetchRepos() {
  if (process.env.REPOS_JSON) return JSON.parse(await readFile(process.env.REPOS_JSON, "utf8"));
  return fetchAll(`https://api.github.com/users/${GH_USER}/repos?type=owner`, GITHUB_TOKEN);
}

// 로그는 누구나 볼 수 있으니 고르지 않은 비공개 레포의 이름은 찍지 않는다
async function fetchChosen() {
  if (!SHELF_TOKEN) return [];
  try {
    const list = await fetchAll("https://api.github.com/user/repos?visibility=private&affiliation=owner", SHELF_TOKEN);
    return list.filter((r) => Array.isArray(r.topics) && r.topics.includes(TOPIC));
  } catch (e) {
    console.log(`::warning::비공개 레포를 읽지 못해 공개 레포만 반영한다 - ${e.message.split(":")[0]}`);
    return [];
  }
}

async function main() {
  const before = await readFile(shelfPath, "utf8");
  const data = JSON.parse(before);
  if (!Array.isArray(data.shelves) || !data.shelves.length) throw new Error("data/shelf.json: shelves 가 없다");

  const listed = await fetchRepos();
  if (!Array.isArray(listed)) throw new Error("레포 목록이 배열이 아니다");
  const { log, skipped } = mergeRepos(data, listed, await fetchChosen());

  const after = JSON.stringify(data, null, 2) + "\n";
  console.log(`Sync shelf${DRY_RUN ? " (DRY_RUN)" : ""}`);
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
