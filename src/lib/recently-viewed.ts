'use client'
const KEY = 'fo_recently_viewed_v2'
const MAX = 8

export interface RecentItem { id: string; name: string; category: string }

export function getRecent(): RecentItem[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((x) => x?.id && x?.name) : []
  } catch { return [] }
}

export function recordView(item: RecentItem) {
  try {
    localStorage.setItem(KEY, JSON.stringify([item, ...getRecent().filter((x) => x.id !== item.id)].slice(0, MAX)))
  } catch { /* private browsing: nothing to remember */ }
}
