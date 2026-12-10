import { useCallback, useEffect, useRef, useState } from "react";
import { SteamGame } from "../types/steam";
import { SteamService } from "../services/SteamService";

export const useSteamSearch = () => {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<SteamGame[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isDetailsLoading, setIsDetailsLoading] = useState(false);
    const [selectedGame, setSelectedGame] = useState<SteamGame | null>(null);
    const [searchTrigger, setSearchTrigger] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const searchRequestId = useRef(0);
    const detailsRequestId = useRef(0);

    useEffect(() => {
        const currentRequest = ++searchRequestId.current;
        if (!query.trim()) {
            setResults([]);
            setIsLoading(false);
            setError(null);
            return;
        }

        setIsLoading(true);
        setError(null);

        const timer = setTimeout(() => {
            SteamService.searchGames(query)
                .then((games) => {
                    if (currentRequest === searchRequestId.current) setResults(games);
                })
                .catch(() => {
                    if (currentRequest === searchRequestId.current) {
                        setResults([]);
                        setError("Não foi possível buscar jogos agora.");
                    }
                })
                .finally(() => {
                    if (currentRequest === searchRequestId.current) setIsLoading(false);
                });
        }, 300);

        return () => clearTimeout(timer);
    }, [query, searchTrigger]);

    const triggerSearch = () => {
        if (!query.trim()) return;
        setSearchTrigger((previous) => previous + 1);
    };

    const selectGame = (appId: string) => {
        const searchResult = results.find((game) => game.id === appId);
        const searchImage = searchResult?.image;
        const currentRequest = ++detailsRequestId.current;
        setError(null);
        setIsDetailsLoading(true);

        SteamService.getGameDetails(appId, searchImage)
            .then((game) => {
                if (currentRequest !== detailsRequestId.current) return;
                if (game) {
                    setSelectedGame(game);
                } else {
                    setError("Detalhes indisponíveis; os dados básicos foram mantidos.");
                    if (searchResult) setSelectedGame(searchResult);
                }
            })
            .catch(() => {
                if (currentRequest !== detailsRequestId.current) return;
                setError("Sem conexão com a Steam; os dados básicos foram mantidos.");
                if (searchResult) setSelectedGame(searchResult);
            })
            .finally(() => {
                if (currentRequest === detailsRequestId.current) setIsDetailsLoading(false);
            });
    };

    const resetSearch = useCallback(() => {
        searchRequestId.current += 1;
        detailsRequestId.current += 1;
        setQuery("");
        setResults([]);
        setSelectedGame(null);
        setError(null);
        setIsLoading(false);
        setIsDetailsLoading(false);
    }, []);

    return {
        query,
        setQuery,
        results,
        isLoading,
        isDetailsLoading,
        triggerSearch,
        selectGame,
        selectedGame,
        error,
        resetSearch,
    };
};
