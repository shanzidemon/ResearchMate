"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Search,
  SlidersHorizontal,
  ChevronDown,
  Plus,
  ArrowUpDown,
  RotateCcw,
  X,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { fitReasons, matchesSearch } from "@/lib/model";
import type { Catalog, Profile, Summary } from "@/lib/types";
import { Empty, Notice } from "./Notice";
export function Board({
  posts,
  catalog,
  profile,
}: {
  posts: Summary[];
  catalog: Catalog;
  profile: Profile | null;
}) {
  const params = useSearchParams();
  const [expanded, setExpanded] = useState(false);
  const query = params.get("q") || "",
    kind = params.get("type") || "",
    domain = params.get("domain") || "",
    sub = params.get("sub") || "",
    min = params.get("places") || "1",
    fit = params.get("fit") === "1",
    old = params.get("sort") === "old";
  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const s = next.toString();
    window.history.replaceState(null, "", s ? "/?" + s : "/");
  }
  function clear() {
    window.history.replaceState(null, "", "/");
  }
  const results = posts.filter(
    (p) =>
      (!kind || kind === p.kind) &&
      (!domain || domain === p.domain) &&
      (!sub || p.subdomain === sub) &&
      (min === "0" || (p.state === "Open" && p.places >= Number(min))) &&
      (!fit || fitReasons(p, profile).length > 0) &&
      matchesSearch(p, query),
  );
  if (old) results.reverse();
  const active = !!(kind || domain || sub || fit || min !== "1");
  const filters = (
    <>
      <div className="filter-head">
        <h2>
          <SlidersHorizontal size={16} />
          Filters
        </h2>
        {active && (
          <button className="text-btn" onClick={clear}>
            Reset
          </button>
        )}
      </div>
      <fieldset>
        <legend>Project type</legend>
        {["", "Thesis", "Research"].map((v) => (
          <label className="check" key={v}>
            <input
              type="radio"
              name="kind"
              checked={kind === v}
              onChange={() => update({ type: v })}
            />
            {v || "All projects"}
          </label>
        ))}
      </fieldset>
      <div className="filter-group">
        <label>
          Academic field
          <select
            value={domain}
            onChange={(e) => update({ domain: e.target.value, sub: "" })}
          >
            <option value="">All domains</option>
            {Object.keys(catalog.fields)
              .sort()
              .map((v) => (
                <option key={v}>{v}</option>
              ))}
          </select>
        </label>
        {domain && (
          <label>
            Subdomain
            <select
              value={sub}
              onChange={(e) => update({ sub: e.target.value })}
            >
              <option value="">All subdomains</option>
              {[
                ...new Set([
                  ...(catalog.fields[domain] || []),
                  ...posts
                    .filter((p) => p.domain === domain && p.subdomain)
                    .map((p) => p.subdomain!),
                ]),
              ]
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
        )}
      </div>
      <div className="filter-group">
        <label>
          Open places
          <select
            value={min}
            onChange={(e) => update({ places: e.target.value })}
          >
            <option value="1">At least 1 place</option>
            <option value="2">At least 2 places</option>
            <option value="3">At least 3 places</option>
            <option value="0">Any status</option>
          </select>
        </label>
      </div>
      <div className="filter-group">
        <label className="check">
          <input
            type="checkbox"
            checked={fit}
            onChange={(e) => update({ fit: e.target.checked ? "1" : "" })}
          />
          Fits my profile
        </label>
        <p className="hint">Shares a skill or fits your available hours.</p>
        {!profile && (
          <Link
            className="small-link"
            href={"/profile?next=" + encodeURIComponent("/?fit=1")}
          >
            Set up your profile
          </Link>
        )}
      </div>
    </>
  );
  const back = params.toString() ? "/?" + params.toString() : "/";
  return (
    <>
      <section className="board-banner">
        <div>
          <h1>Opportunity board</h1>
          <p>Find a partner for your thesis or independent research.</p>
        </div>
        <div className="board-art" aria-hidden="true" />
      </section>
      <div className="board-layout">
        <div className="search-row">
          <label className="search">
            <Search size={20} />
            <input
              type="search"
              aria-label="Search opportunities"
              placeholder="Search title, topic or skill"
              value={query}
              onChange={(e) => update({ q: e.target.value })}
            />
          </label>
          <button
            className="mobile-filter secondary"
            aria-expanded={expanded}
            aria-controls="board-filters"
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal size={17} />
            Filters
          </button>
        </div>
        <aside
          id="board-filters"
          className={"filters " + (expanded ? "is-open" : "")}
          aria-label="Board filters"
        >
          {filters}
        </aside>
        <section className="results" aria-label="Opportunities">
          <div className="result-bar">
            <h2 aria-live="polite">
              {results.length}{" "}
              {results.length === 1 ? "opportunity" : "opportunities"}
            </h2>
            <label className="sort">
              <ArrowUpDown size={15} />
              <select
                aria-label="Sort opportunities"
                value={old ? "old" : ""}
                onChange={(e) => update({ sort: e.target.value })}
              >
                <option value="">Newest first</option>
                <option value="old">Oldest first</option>
              </select>
              <ChevronDown size={14} />
            </label>
          </div>
          {(active || query) && (
            <div className="active-filters">
              <button onClick={clear}>
                <X size={14} /> Clear filters{query ? " and search" : ""}
              </button>
            </div>
          )}
          <div className="notices">
            {results.map((p) => (
              <Notice
                key={p.id}
                post={p}
                href={
                  "/opportunity/" + p.id + "?back=" + encodeURIComponent(back)
                }
                reasons={fitReasons(p, profile)}
              />
            ))}
          </div>
          {!results.length &&
            (posts.length ? (
              <Empty title="No matching opportunities">
                <p>
                  Try another skill or clear the filters to see more projects.
                </p>
                <button className="secondary" onClick={clear}>
                  <RotateCcw size={16} />
                  Clear filters
                </button>
              </Empty>
            ) : (
              <Empty title="Be the first to post an opportunity">
                <p>
                  Have a topic in mind or want to choose one together? Tell
                  students who you’re looking for.
                </p>
                <Link href="/post" className="primary">
                  <Plus size={17} />
                  Post an opportunity
                </Link>
              </Empty>
            ))}
        </section>
      </div>
    </>
  );
}
