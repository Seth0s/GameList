import { useCallback, useEffect, useState } from "react";

import { Game } from "../types";
import { colors, fallbackImages } from "../constant/colors";
import { useSteamSearch } from "../hooks/useSteamSearch";
import { DatePicker } from "./DatePicker";

const IconSearch = () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.5 4.5" />
    </svg>
);

interface ModalGameProps {
    isOpen: boolean;
    onClose: () => void;
    onAddGame: (game: Omit<Game, "id">) => Promise<void>;
    gameToEdit?: Game | null;
    onUpdateGame?: (game: Game) => Promise<void>;
}

// Data de hoje formatada como DD/MM/YYYY
const getTodayDate = (): string => {
    const today = new Date();
    const day = String(today.getDate()).padStart(2, "0");
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const year = today.getFullYear();
    return `${day}/${month}/${year}`;
};

export const ModalGame = ({ isOpen, onClose, onAddGame, gameToEdit, onUpdateGame }: ModalGameProps) => {
    // ─── State local do formulário ───────────────────────────
    const [mode, setMode] = useState<"steam" | "manual">("steam");
    const [name, setName] = useState("");
    const [image, setImage] = useState("");
    const [bannerImage, setBannerImage] = useState("");
    const [genre, setGenre] = useState("");
    const [rating, setRating] = useState<number>(0);
    const [dateFinished, setDateFinished] = useState(getTodayDate());
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const { query, setQuery, results, isLoading, isDetailsLoading, triggerSearch, selectGame, selectedGame, error: steamError, resetSearch } = useSteamSearch();

    const resetForm = useCallback(() => {
        setMode("steam");
        setName("");
        setImage("");
        setBannerImage("");
        setGenre("");
        setRating(0);
        setDateFinished(getTodayDate());
        setSaveError(null);
        resetSearch();
    }, [resetSearch]);

    const handleClose = useCallback(() => {
        if (isSaving) return;
        onClose();
    }, [onClose, isSaving]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !isSaving) handleClose();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOpen, isSaving, handleClose]);

    useEffect(() => {
        if (!isOpen) resetForm();
    }, [isOpen, resetForm]);

    useEffect(() => {
        if (!isOpen || !gameToEdit) return;
        setMode("manual");
        setName(gameToEdit.name);
        setImage(gameToEdit.image);
        setBannerImage(gameToEdit.bannerImage ?? "");
        setGenre(gameToEdit.genre ?? "");
        setRating(gameToEdit.rating);
        setDateFinished(gameToEdit.dateFinished);
    }, [isOpen, gameToEdit]);


    const handleSave = async () => {
        if (!name.trim() || isDetailsLoading || isSaving) return;
        setIsSaving(true);
        setSaveError(null);
        try {
            const gameData = {
                name: name.trim(),
                image,
                bannerImage: bannerImage || undefined,
                genre: genre || undefined,
                rating,
                dateFinished,
            };
            if (gameToEdit && onUpdateGame) {
                await onUpdateGame({ ...gameData, id: gameToEdit.id });
                onClose();
            } else {
                await onAddGame(gameData);
            }
            resetForm();
        } catch {
            setSaveError("Não foi possível salvar o jogo. Tente novamente.");
        } finally {
            setIsSaving(false);
        }
    };

    useEffect(() => {
        if (selectedGame) {
            setName(selectedGame.name);
            setImage(selectedGame.image);
            setBannerImage(selectedGame.bannerImage ?? "");
            setGenre(selectedGame.genre ?? "");
        }
    }, [selectedGame]);

    if (!isOpen) return null;

    // Seleciona um jogo da lista de resultados
    const handleSelectGame = (appId: string) => {
        selectGame(appId);
        setQuery(""); // limpa a busca após selecionar
    };

    // Alterna entre modo Steam e Manual
    const handleModeSwitch = (newMode: "steam" | "manual") => {
        if (newMode === mode) return;
        setMode(newMode);
        setName("");
        setImage("");
        setBannerImage("");
        setGenre("");
        resetSearch();
    };

    // Dropdown só aparece quando tem query digitada E resultados
    const showDropdown = query.trim().length > 0 && results.length > 0;

    return (
        <>
            {/* Overlay */}
            <div className="game-modal-overlay" onClick={handleClose} />

            {/* Modal */}
            <div className="game-modal-layer">
                <div
                    className="game-modal"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="add-game-title"
                >

                    {/* Header */}
                    <div className="game-modal-header">
                        <h1 id="add-game-title">
                            {gameToEdit ? "Editar Jogo" : "Adicionar Novo Jogo"}
                        </h1>
                        <button
                            onClick={handleClose}
                            aria-label="Fechar"
                            className="game-modal-close"
                        >
                            ✕
                        </button>
                    </div>

                    {/* Body */}
                    <div className="game-modal-body">

                        {/* Mode Toggle: Steam / Manual */}
                        <div className="game-modal-mode">
                            <button
                                onClick={() => handleModeSwitch("steam")}
                                className={`game-modal-mode-button ${mode === "steam" ? "selected" : ""}`}
                            >
                                <svg width="14" height="14" viewBox="0 0 256 256" fill="currentColor">
                                    <path d="M127.8 0C57.7 0 1 55.5 0 125.2l68.6 28.3c5.8-4 12.8-6.3 20.4-6.3l30.6-44.3c0-.3 0-.6 0-.9 0-22.6 18.4-41 41-41s41 18.4 41 41-18.4 41-41 41h-1l-43.6 31.1c0 .5 0 1 0 1.5 0 17-13.8 30.7-30.7 30.7-15 0-27.5-10.8-30.2-25L3.4 155.6C20.1 211.4 72 252 131.6 252c72 0 124.4-58.4 124.4-126.1C256 56.5 198.4 0 127.8 0zM79.6 218.2l-15.6-6.4c2.8 5.8 7.4 10.8 13.6 13.4 13.4 5.6 28.9-.8 34.5-14.2 2.7-6.5 2.7-13.6 0-20.1-2.7-6.5-7.8-11.5-14.3-14.2-6.4-2.6-13.2-2.4-19.2.2l16.1 6.7c9.9 4.1 14.6 15.4 10.5 25.3-4.1 9.9-15.4 14.6-25.6 9.3zm101-116.2c0-15.1-12.3-27.3-27.3-27.3-15.1 0-27.3 12.2-27.3 27.3 0 15.1 12.2 27.3 27.3 27.3 15 0 27.3-12.2 27.3-27.3z"/>
                                </svg>
                                Steam
                            </button>
                            <button
                                onClick={() => handleModeSwitch("manual")}
                                className={`game-modal-mode-button ${mode === "manual" ? "selected" : ""}`}
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                </svg>
                                Manual
                            </button>
                        </div>

                        {/* Steam Mode: Search Input + Dropdown */}
                        {mode === "steam" && (
                            <div className="relative">
                                <span className="game-modal-input-icon" style={{ color: colors.textMuted }}><IconSearch /></span>
                                <input
                                    type="text"
                                    placeholder="Buscar na Steam..."
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.preventDefault();
                                            triggerSearch();
                                        }
                                    }}
                                    className="game-modal-input with-icon"
                                    style={{
                                        color: colors.textPrimary,
                                    }}
                                />

                                {/* Search Results Dropdown */}
                                {showDropdown && (
                                    <div className="game-modal-results">
                                        {results.map((game) => (
                                            <div
                                                key={game.id}
                                                onClick={() => handleSelectGame(game.id)}
                                                className="game-modal-result"
                                            >
                                                <div className="game-modal-result-image">
                                                    <img className="w-full h-full object-cover" src={game.image} alt={game.name} />
                                                </div>
                                                <span className="text-sm truncate" style={{ color: colors.textPrimary }}>{game.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Loading indicator */}
                                {isLoading && query.trim().length > 0 && (
                                    <div
                                        className="game-modal-loading"
                                        style={{
                                            color: colors.textMuted,
                                        }}
                                    >
                                        Buscando...
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Manual Mode: Nome do jogo */}
                        {mode === "manual" && (
                            <div className="relative">
                                <span className="game-modal-input-icon" style={{ color: colors.textMuted }}>🎮</span>
                                <input
                                    type="text"
                                    placeholder="Nome do jogo..."
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="game-modal-input with-icon"
                                    style={{
                                        color: colors.textPrimary,
                                    }}
                                />
                            </div>
                        )}

                        {/* Game Preview */}
                        <div
                            className="game-modal-preview"
                        >
                            <div className="game-modal-cover">
                                <img
                                    className="w-full h-full object-contain"
                                    src={image || fallbackImages.cover}
                                    alt={name || "Game"}
                                    onError={(e) => {
                                        if (e.currentTarget.src !== fallbackImages.cover) {
                                            e.currentTarget.src = fallbackImages.cover;
                                        }
                                    }}
                                />
                            </div>
                            <div className="flex flex-col gap-1.5 min-w-0">
                                <h2 className="text-sm font-semibold truncate" style={{ color: colors.textPrimary }}>
                                    {name || "Digite o nome do jogo"}
                                </h2>
                                {/* Aviso quando detalhes não foram carregados */}
                                {steamError && mode === "steam" && (
                                    <p className="text-[11px] leading-tight" style={{ color: "#ef4444" }}>
                                        ⚠ {steamError}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Rating + Date Row */}
                        {saveError && (
                            <p role="alert" className="text-xs" style={{ color: "#ef4444" }}>
                                {saveError}
                            </p>
                        )}
                        <div className="flex flex-row gap-3">
                            <div className="flex-1 relative">
                                <span className="game-modal-input-icon" style={{ color: colors.accent }}>★</span>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="10"
                                    placeholder="9.5"
                                    value={rating || ""}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (val === "") { setRating(0); return; }
                                        const num = parseFloat(val);
                                        if (isNaN(num)) return;
                                        setRating(Math.min(10, Math.max(0, num)));
                                    }}
                                    className="game-modal-input with-icon"
                                    style={{
                                        color: colors.textPrimary,
                                    }}
                                />
                            </div>
                            <DatePicker value={dateFinished} onChange={setDateFinished} />
                        </div>
                    </div>

                    {/* Footer Buttons */}
                    <div className="game-modal-footer">
                        <button
                            onClick={handleSave}
                            disabled={!name.trim() || isSaving || isDetailsLoading}
                            className="game-modal-save"
                        >
                            {isSaving ? "Salvando..." : isDetailsLoading ? "Carregando..." : gameToEdit ? "✓ Salvar alterações" : "✓ Salvar Jogo"}
                        </button>
                        <button
                            onClick={handleClose}
                            className="game-modal-cancel"
                        >
                            Cancelar
                        </button>
                    </div>

                </div>
            </div>
        </>
    );
}
