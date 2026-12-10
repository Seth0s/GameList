import { Suspense, lazy, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { GameCard } from "./components/GameCard"
import { ModalGame } from "./components/ModalGame"
const StatsPanel = lazy(() => import("./components/StatsPanel").then((m) => ({ default: m.StatsPanel })))
import { useAdaptiveTheme } from "./hooks/useAdaptiveTheme"
import { useGameList } from "./hooks/useGameList"
import { windowAPI } from "./services/tauriApi"

type ResizeDirection = "East" | "North" | "NorthEast" | "NorthWest" | "South" | "SouthEast" | "SouthWest" | "West"

type ActiveView = "games" | "stats"
type SortMode = "recent" | "rating" | "alphabetical"

type IconName =
  | "grid"
  | "chart"
  | "plus"
  | "trash"
  | "search"
  | "chevron"
  | "trophy"
  | "spark"
  | "calendar"
  | "star"
  | "close"
  | "minimize"
  | "maximize"
  | "filter"
  | "arrow"

const Icon = ({ name, size = 18 }: { name: IconName; size?: number }) => {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  }

  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    chart: <><path d="M4 19V5" /><path d="M4 19h17" /><path d="m7 15 3-4 3 2 5-7" /><path d="M18 6h2v2" /></>,
    plus: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="m6 7 1 13h10l1-13M9 7V4h6v3" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    trophy: <><path d="M8 21h8M12 17v4M6 3h12v7a6 6 0 0 1-12 0V3Z" /><path d="M6 6H4a2 2 0 0 0 0 4h2M18 6h2a2 2 0 0 1 0 4h-2" /></>,
    spark: <><path d="m12 3-1.2 4.8L6 9l4.8 1.2L12 15l1.2-4.8L18 9l-4.8-1.2L12 3Z" /><path d="m19 15-.6 2.4L16 18l2.4.6L19 21l.6-2.4L22 18l-2.4-.6L19 15Z" /></>,
    calendar: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 9h18" /></>,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    minimize: <path d="M5 12h14" />,
    maximize: <rect x="5" y="5" width="14" height="14" rx="1" />,
    filter: <><path d="M4 6h16M7 12h10M10 18h4" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
  }

  return <svg {...common}>{paths[name]}</svg>
}

const formatAverage = (games: { rating: number }[]) => {
  if (!games.length) return "—"
  return (games.reduce((sum, game) => sum + game.rating, 0) / games.length).toFixed(1)
}

const dateKey = (date: string) => {
  const [day, month, year] = date.split("/")
  return year && month && day ? `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` : ""
}

function App() {
  const {
    games,
    isDeleteMode,
    isModalOpen,
    addGame,
    updateGame,
    openModal,
    closeModal,
    toggleDeleteMode,
    deleteGame,
  } = useGameList()

  const { applyTheme, activeGameId } = useAdaptiveTheme()
  const [activeView, setActiveView] = useState<ActiveView>("games")
  const [search, setSearch] = useState("")
  const [selectedGenre, setSelectedGenre] = useState("all")
  const [sortMode, setSortMode] = useState<SortMode>("recent")
  const [gameToEdit, setGameToEdit] = useState<(typeof games)[number] | null>(null)
  const resizeDirections: { edge: string; direction: ResizeDirection }[] = [
    { edge: "top", direction: "North" },
    { edge: "bottom", direction: "South" },
    { edge: "left", direction: "West" },
    { edge: "right", direction: "East" },
    { edge: "top-left", direction: "NorthWest" },
    { edge: "top-right", direction: "NorthEast" },
    { edge: "bottom-left", direction: "SouthWest" },
    { edge: "bottom-right", direction: "SouthEast" },
  ]

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLocaleLowerCase() === "n" && !isModalOpen && !event.ctrlKey && !event.metaKey && !(event.target instanceof HTMLElement && (event.target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(event.target.tagName)))) {
        event.preventDefault()
        openModal()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isModalOpen, openModal])

  const genres = useMemo(() => {
    const values = games.flatMap((game) => (game.genre ?? "").split(",").map((genre) => genre.trim()).filter(Boolean))
    return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b))
  }, [games])

  const visibleGames = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase()
    return games
      .filter((game) => {
        const matchesSearch = !normalizedSearch || game.name.toLocaleLowerCase().includes(normalizedSearch)
        const matchesGenre = selectedGenre === "all" || game.genre?.split(",").map((genre) => genre.trim()).includes(selectedGenre)
        return matchesSearch && matchesGenre
      })
      .sort((a, b) => {
        if (sortMode === "rating") return b.rating - a.rating
        if (sortMode === "alphabetical") return a.name.localeCompare(b.name)
        return dateKey(b.dateFinished).localeCompare(dateKey(a.dateFinished))
      })
  }, [games, search, selectedGenre, sortMode])

  const bestGame = useMemo(() => games.reduce<(typeof games)[number] | undefined>(
    (best, game) => !best || game.rating > best.rating ? game : best,
    undefined,
  ), [games])
  const recentGame = useMemo(() => {
    return games.reduce<(typeof games)[number] | undefined>(
      (recent, game) => !recent || dateKey(game.dateFinished) > dateKey(recent.dateFinished) ? game : recent,
      undefined,
    )
  }, [games])

  const selectView = (view: ActiveView) => {
    setActiveView(view)
    if (view !== "games") setIsDeleteModeSafe(false)
  }

  const openAddGame = () => { setGameToEdit(null); openModal() }
  const openEditGame = (game: (typeof games)[number]) => { setGameToEdit(game); openModal() }
  const closeGameModal = () => {
    setGameToEdit(null)
    closeModal()
  }

  const setIsDeleteModeSafe = (value: boolean) => {
    if (value !== isDeleteMode) toggleDeleteMode()
  }

  return (
    <div className="app-shell">
      {resizeDirections.map(({ edge, direction }) => (
        <div
          key={edge}
          className={`resize-edge resize-edge-${edge}`}
          onMouseDown={() => void windowAPI.startResize(direction)}
        />
      ))}
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><img src="/icon.png" alt="" /></div>
          <div>
            <p className="brand-name">GAME<span>LIST</span></p>
            <p className="brand-caption">YOUR COMPLETION LOG</p>
          </div>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Navegação principal">
          <button className={`nav-item ${activeView === "games" ? "active" : ""}`} aria-current={activeView === "games" ? "page" : undefined} onClick={() => selectView("games")}>
            <Icon name="grid" size={17} />
            <span>Minha biblioteca</span>
            <span className="nav-count">{games.length}</span>
          </button>
          <button className={`nav-item ${activeView === "stats" ? "active" : ""}`} aria-current={activeView === "stats" ? "page" : undefined} onClick={() => selectView("stats")}>
            <Icon name="chart" size={17} />
            <span>Insights</span>
          </button>
        </nav>

        <div className="sidebar-section-label">Ações rápidas</div>
        <button className="sidebar-action" onClick={openAddGame}>
          <span className="action-icon"><Icon name="plus" size={16} /></span>
          <span>Adicionar jogo</span>
          <span className="shortcut">N</span>
        </button>
        <button className={`sidebar-action ${isDeleteMode && activeView === "games" ? "danger-active" : ""}`} onClick={() => setIsDeleteModeSafe(!isDeleteMode)} disabled={activeView !== "games"}>
          <span className="action-icon"><Icon name="trash" size={16} /></span>
          <span>Modo remover</span>
        </button>

        <div className="sidebar-spacer" />
        <div className="sidebar-summary">
          <div className="summary-orb"><Icon name="trophy" size={17} /></div>
          <div>
            <p className="summary-value">{games.length}</p>
            <p className="summary-label">jogos zerados</p>
          </div>
          <span className="summary-arrow"><Icon name="arrow" size={15} /></span>
        </div>
        <p className="sidebar-footer">v2.0 · OFFLINE FIRST</p>
      </aside>

      <section className="main-panel">
        <header className="topbar" data-tauri-drag-region>
          <div className="breadcrumbs">
            <span>GAME<span>LIST</span></span>
            <Icon name="chevron" size={13} />
            <strong>{activeView === "games" ? "Biblioteca" : "Insights"}</strong>
          </div>
          <div className="window-actions">
            <button onClick={() => windowAPI.minimize()} aria-label="Minimizar"><Icon name="minimize" size={15} /></button>
            <button onClick={() => windowAPI.maximize()} aria-label="Maximizar"><Icon name="maximize" size={13} /></button>
            <button className="close-window" onClick={() => windowAPI.close()} aria-label="Fechar"><Icon name="close" size={15} /></button>
          </div>
        </header>

        {activeView === "games" ? (
          <main className="content-scroll">
            <section className="welcome-row">
              <div>
                <p className="eyebrow"><span className="eyebrow-dot" /> SEU PROGRESSO, DO SEU JEITO</p>
                <h1>Olá, player<span>.</span></h1>
                <p className="welcome-copy">Um registro pessoal das histórias que você já terminou.</p>
              </div>
              <button className="primary-button" onClick={openAddGame}><Icon name="plus" size={17} /> Adicionar jogo</button>
            </section>

            <section className="feature-grid">
              <div className="feature-card collection-card">
                <div className="feature-card-glow" />
                <div className="feature-content">
                  <p className="feature-kicker">COLEÇÃO COMPLETA</p>
                  <p className="feature-number">{games.length.toString().padStart(2, "0")}</p>
                  <p className="feature-description">jogos registrados na sua jornada</p>
                </div>
                <div className="feature-side-stat"><span>MÉDIA</span><strong>{formatAverage(games)}</strong><small>/ 10</small></div>
                <div className="feature-grid-lines" />
              </div>
              <div className="feature-card highlight-card" style={bestGame?.bannerImage ? { backgroundImage: `linear-gradient(90deg, rgba(18,20,28,.97) 0%, rgba(18,20,28,.72) 58%, rgba(18,20,28,.35) 100%), url(${bestGame.bannerImage})` } : undefined}>
                <div className="highlight-copy">
                  <p className="feature-kicker"><Icon name="star" size={13} /> MELHOR AVALIADO</p>
                  <h2>{bestGame?.name ?? "Sua próxima conquista"}</h2>
                  <p>{bestGame ? "O jogo que mais marcou seu ranking pessoal." : "Adicione seu primeiro jogo para começar."}</p>
                </div>
                {bestGame && <div className="highlight-rating"><strong>{bestGame.rating.toFixed(1)}</strong><span>/10</span></div>}
              </div>
            </section>

            <section className="library-heading">
              <div>
                <div className="section-title-row"><h2>Biblioteca</h2><span className="section-count">{visibleGames.length} de {games.length}</span></div>
                <p>Suas experiências concluídas, em um só lugar.</p>
              </div>
              {recentGame && <div className="last-finished"><span className="status-dot" /> Último zerado <strong>{recentGame.name}</strong></div>}
            </section>

            <section className="library-toolbar">
              <label className="search-field">
                <Icon name="search" size={16} />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar na biblioteca..." aria-label="Buscar na biblioteca" />
                {search && <button onClick={() => setSearch("")} aria-label="Limpar busca"><Icon name="close" size={13} /></button>}
              </label>
              <div className="toolbar-divider" />
              <label className="select-field"><Icon name="filter" size={15} /><select value={selectedGenre} onChange={(event) => setSelectedGenre(event.target.value)}><option value="all">Todos os gêneros</option>{genres.map((genre) => <option key={genre} value={genre}>{genre}</option>)}</select><Icon name="chevron" size={13} /></label>
              <label className="select-field sort-select"><select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)}><option value="recent">Mais recentes</option><option value="rating">Melhor avaliados</option><option value="alphabetical">Ordem alfabética</option></select><Icon name="chevron" size={13} /></label>
            </section>

            {visibleGames.length > 0 ? (
              <div className="game-grid" id="content">
                {visibleGames.map((game) => <GameCard key={game.id} game={game} isDeleteMode={isDeleteMode} isActive={activeGameId.current === game.id} onDelete={deleteGame} onSelect={applyTheme} onEdit={openEditGame} />)}
              </div>
            ) : (
              <div className="empty-library">
                <div className="empty-icon"><Icon name={games.length ? "search" : "spark"} size={25} /></div>
                <h3>{games.length ? "Nada encontrado" : "Sua biblioteca está esperando"}</h3>
                <p>{games.length ? "Tente ajustar a busca ou trocar o filtro." : "Registre seu primeiro jogo zerado e comece a construir seu histórico."}</p>
                {!games.length && <button className="primary-button" onClick={openAddGame}><Icon name="plus" size={16} /> Adicionar primeiro jogo</button>}
              </div>
            )}
          </main>
        ) : (
          <Suspense fallback={<main className="content-scroll" />}><StatsPanel games={games} /></Suspense>
        )}

      <footer className="app-footer"><span>GAME<span>LIST</span> · seu histórico, sua história</span><span><span className="online-dot" /> dados salvos localmente</span></footer>
      </section>

      <ModalGame isOpen={isModalOpen} onClose={closeGameModal} onAddGame={addGame} gameToEdit={gameToEdit} onUpdateGame={updateGame} />
    </div>
  )
}

export default App
