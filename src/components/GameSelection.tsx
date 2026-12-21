import { useEffect, useMemo, useState } from 'react'
import { GAME_CATEGORIES, GAME_IDS, GAMES } from '../config/games'
import type { GameCategory, GameId } from '../config/games'
import { StatsBar } from './StatsBar'
import { LegalLinks } from './LegalLinks'
import { buildLobbyUrl } from '../utils/ws'
import './GameSelection.css'

interface GameSelectionProps {
  onSelectGame: (game: GameId) => void
  onOpenRecords: () => void
}

// 인원 필터 선택지 — 2인부터 10인까지. 고르지 않은 상태가 기본이다.
const PLAYER_CHOICES = [2, 3, 4, 5, 6, 7, 8, 9, 10]

// 검색어 정규화 — 공백을 지우고 소문자로. "노 땡스"로도 "노 땡스!"가 잡힌다.
const normalize = (s: string) => s.replace(/\s+/g, '').toLowerCase()

export function GameSelection({ onSelectGame, onOpenRecords }: GameSelectionProps) {
  // 상대를 기다리는 사람이 있는 게임 — 15초마다 갱신 (실패하면 조용히 무시)
  const [waiting, setWaiting] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<GameCategory | null>(null)
  const [players, setPlayers] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      fetch(buildLobbyUrl())
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!cancelled && json) setWaiting(json.waiting ?? [])
        })
        .catch(() => {})
    load()
    const timer = setInterval(load, 15000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  const visible = useMemo(() => {
    const q = normalize(query)
    return GAME_IDS.filter((id) => {
      const game = GAMES[id]
      if (category && !game.categories.includes(category)) return false
      // 그 인원으로 실제 플레이 가능한 게임만
      if (players && (players < game.minPlayers || players > game.maxPlayers))
        return false
      if (!q) return true
      // 제목·설명·태그·카테고리를 통째로 훑는다 ("주사위"로도 찾힌다)
      const haystack = normalize(
        [game.title, game.description, game.tag, game.categories.join(' ')].join(' ')
      )
      return haystack.includes(q)
    })
  }, [query, category, players])

  const filtered = query !== '' || category !== null || players !== null
  const resetFilters = () => {
    setQuery('')
    setCategory(null)
    setPlayers(null)
  }

  return (
    <div className="game-selection">
      <div className="game-selection-container">
        <header className="game-selection-header">
          {/* 머리말은 고정 문구다. 게임 수가 늘어도 절대 바꾸지 않는다. */}
          <span className="game-selection-eyebrow">두 사람을 위한 보드게임</span>
          <h1 className="game-selection-title">게임 선택</h1>
        </header>

        <div className="game-filters">
          <div className="game-search">
            <svg
              className="game-search-icon"
              viewBox="0 0 16 16"
              width="14"
              height="14"
              aria-hidden="true"
            >
              <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10.5 10.5 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              className="game-search-input"
              placeholder="게임 이름이나 갈래로 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="게임 검색"
            />
            {query !== '' && (
              <button
                type="button"
                className="game-search-clear"
                onClick={() => setQuery('')}
                aria-label="검색어 지우기"
              >
                <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
                  <path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>

          <div className="game-tabs" role="group" aria-label="갈래 필터">
            <button
              type="button"
              className={`game-tab ${category === null ? 'on' : ''}`}
              aria-pressed={category === null}
              onClick={() => setCategory(null)}
            >
              전체
            </button>
            {GAME_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`game-tab ${category === c ? 'on' : ''}`}
                aria-pressed={category === c}
                onClick={() => setCategory(category === c ? null : c)}
              >
                {c}
              </button>
            ))}
          </div>

          {/* 인원은 고른 것만 표시한다. 한 번 더 누르면 풀린다 */}
          <div className="game-players" role="group" aria-label="인원 필터">
            <span className="game-players-label">인원</span>
            {PLAYER_CHOICES.map((n) => (
              <button
                key={n}
                type="button"
                className={`game-player-chip ${players === n ? 'on' : ''}`}
                aria-pressed={players === n}
                aria-label={`${n}인`}
                onClick={() => setPlayers(players === n ? null : n)}
              >
                {n}
              </button>
            ))}
          </div>

          {filtered && (
            <div className="game-filter-summary">
              <span>
                {GAME_IDS.length}종 가운데 {visible.length}종
              </span>
              <button type="button" className="game-filter-reset" onClick={resetFilters}>
                필터 초기화
              </button>
            </div>
          )}
        </div>

        {visible.length === 0 ? (
          <div className="game-empty">
            <p className="game-empty-title">조건에 맞는 게임이 없습니다.</p>
            <p className="game-empty-hint">
              검색어를 줄이거나 인원 조건을 풀어보세요.
            </p>
            <button type="button" className="game-filter-reset" onClick={resetFilters}>
              필터 초기화
            </button>
          </div>
        ) : (
          <div className="game-cards">
            {visible.map((id, index) => {
              const game = GAMES[id]
              // 카드 색은 목록에서의 자리로 정한다. 게임마다 고정색을 박아 두면
              // 게임이 늘거나 필터로 목록이 바뀔 때 검정·크림이 뒤죽박죽 섞인다.
              const theme = index % 2 === 0 ? 'dark' : 'cream'
              return (
                <button
                  key={id}
                  type="button"
                  className={`game-card ${theme}`}
                  onClick={() => onSelectGame(id)}
                >
                  <div className="game-card-content">
                    {waiting.includes(id) && (
                      <span className="game-card-waiting">상대 대기 중</span>
                    )}
                    <span className="game-card-tag">{game.tag}</span>
                    <h2>{game.title}</h2>
                    <p className="game-description">{game.description}</p>
                    <div className="game-meta">
                      <span>{game.players}</span>
                      <span>{game.duration}</span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}

        <StatsBar onOpen={onOpenRecords} />
        <LegalLinks />
      </div>
    </div>
  )
}
