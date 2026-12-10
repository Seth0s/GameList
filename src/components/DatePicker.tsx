import { useState, useRef, useEffect } from "react";
import { colors } from "../constant/colors";

interface DatePickerProps {
    value: string; // DD/MM/YYYY
    onChange: (date: string) => void;
}

const MONTHS_SHORT = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

const WEEKDAYS_SHORT = ["D", "S", "T", "Q", "Q", "S", "S"];

/** Converte DD/MM/YYYY → { day, month (0-based), year } */
const parseDate = (str: string) => {
    const [d, m, y] = str.split("/").map(Number);
    const parsed = new Date(y, m - 1, d);
    if (!d || !m || !y || parsed.getFullYear() !== y || parsed.getMonth() !== m - 1 || parsed.getDate() !== d) {
        const today = new Date();
        return { day: today.getDate(), month: today.getMonth(), year: today.getFullYear() };
    }
    return { day: d, month: m - 1, year: y };
};

/** Formata para DD/MM/YYYY */
const formatDate = (day: number, month: number, year: number): string => {
    return `${String(day).padStart(2, "0")}/${String(month + 1).padStart(2, "0")}/${year}`;
};

/** Retorna quantos dias tem o mês */
const daysInMonth = (month: number, year: number) => new Date(year, month + 1, 0).getDate();

/** Retorna o dia da semana do primeiro dia do mês (0 = Dom) */
const firstDayOfMonth = (month: number, year: number) => new Date(year, month, 1).getDay();

export const DatePicker = ({ value, onChange }: DatePickerProps) => {
    const parsed = parseDate(value);
    const [isOpen, setIsOpen] = useState(false);
    const [viewMonth, setViewMonth] = useState(parsed.month);
    const [viewYear, setViewYear] = useState(parsed.year);
    const [selectedDay, setSelectedDay] = useState(parsed.day);
    const [showYearGrid, setShowYearGrid] = useState(false);

    const pickerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setViewMonth(parsed.month);
        setViewYear(parsed.year);
        setSelectedDay(parsed.day);
    }, [parsed.day, parsed.month, parsed.year]);

    // Fecha ao clicar fora
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
                setShowYearGrid(false);
            }
        };
        if (isOpen) document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, [isOpen]);

    const handleDayClick = (day: number) => {
        setSelectedDay(day);
        onChange(formatDate(day, viewMonth, viewYear));
        setIsOpen(false);
        setShowYearGrid(false);
    };

    const prevMonth = () => {
        if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
        else setViewMonth((m) => m - 1);
    };

    const nextMonth = () => {
        if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
        else setViewMonth((m) => m + 1);
    };

    const handleYearSelect = (year: number) => {
        setViewYear(year);
        setShowYearGrid(false);
    };

    // Grid do calendário
    const totalDays = daysInMonth(viewMonth, viewYear);
    const startDay = firstDayOfMonth(viewMonth, viewYear);
    const cells: (number | null)[] = [];
    for (let i = 0; i < startDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);

    // Anos disponíveis
    const currentYear = new Date().getFullYear();
    const years: number[] = [];
    for (let y = currentYear - 10; y <= currentYear + 1; y++) years.push(y);

    const isSelected = (day: number) =>
        day === selectedDay && viewMonth === parsed.month && viewYear === parsed.year;

    const isToday = (day: number) => {
        const now = new Date();
        return day === now.getDate() && viewMonth === now.getMonth() && viewYear === now.getFullYear();
    };

    return (
        <div className="game-modal-date flex-1 relative" ref={pickerRef}>
            {/* Input */}
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: colors.textMuted }}>📅</span>
            <input
                type="text"
                readOnly
                value={value}
                onClick={() => setIsOpen(!isOpen)}
                className="game-modal-input with-icon cursor-pointer"
                style={{
                    color: colors.textPrimary,
                }}
            />

            {/* Calendário — mesmo tamanho do input (w-full), flutuante acima */}
            {isOpen && (
                <div className="game-modal-calendar">
                    {/* Header — mês/ano + setas */}
                    <div className="game-modal-calendar-header">
                        <button
                            onClick={prevMonth}
                            className="game-modal-calendar-nav"
                            style={{ color: colors.textSecondary }}
                        >
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="15 18 9 12 15 6" />
                            </svg>
                        </button>

                        <button
                            onClick={() => setShowYearGrid(!showYearGrid)}
                            className="game-modal-calendar-month"
                            style={{ color: colors.textPrimary }}
                        >
                            {MONTHS_SHORT[viewMonth]} {viewYear}
                        </button>

                        <button
                            onClick={nextMonth}
                            className="game-modal-calendar-nav"
                            style={{ color: colors.textSecondary }}
                        >
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="9 18 15 12 9 6" />
                            </svg>
                        </button>
                    </div>

                    {/* Grid de anos */}
                    {showYearGrid && (
                        <div className="game-modal-calendar-years">
                            {years.map((y) => (
                                <button
                                    key={y}
                                    onClick={() => handleYearSelect(y)}
                                    className={`game-modal-calendar-year${y === viewYear ? " selected" : ""}`}
                                >
                                    {y}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Dias */}
                    {!showYearGrid && (
                        <div className="game-modal-calendar-days">
                            {/* Dias da semana */}
                            <div className="game-modal-weekdays">
                                {WEEKDAYS_SHORT.map((wd, i) => (
                                    <div
                                        key={i}
                                        className="game-modal-weekday"
                                    >
                                        {wd}
                                    </div>
                                ))}
                            </div>

                            {/* Dias do mês */}
                            <div className="game-modal-days-grid">
                                {cells.map((day, i) => (
                                    <div key={i} className="game-modal-day-cell">
                                        {day ? (
                                            <button
                                                onClick={() => handleDayClick(day)}
                                                className={`game-modal-day${isSelected(day) ? " selected" : isToday(day) ? " today" : ""}`}
                                            >
                                                {day}
                                            </button>
                                        ) : (
                                            <span className="game-modal-day-empty" />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
