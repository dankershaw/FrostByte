"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, Map as MapIcon, X, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { isValidWhat3Words, normalizeWhat3Words } from "@/lib/availability";

export interface What3WordsPickerProps {
  value: string;
  onChange: (val: string) => void;
  id?: string;
}

interface W3WSuggestion {
  words: string;
  nearestPlace: string;
  country: string;
  rank?: number;
}

interface LeafletMap {
  setView: (center: [number, number], zoom: number) => LeafletMap;
  on: (event: string, handler: (e: { latlng: { lat: number; lng: number } }) => void) => void;
  remove: () => void;
}

interface LeafletCircleMarker {
  setLatLng: (latlng: [number, number]) => LeafletCircleMarker;
  addTo: (map: LeafletMap) => LeafletCircleMarker;
}

interface LeafletGlobal {
  map: (el: HTMLElement, options?: Record<string, unknown>) => LeafletMap;
  tileLayer: (
    url: string,
    options?: Record<string, unknown>
  ) => { addTo: (map: LeafletMap) => void };
  circleMarker: (
    latlng: [number, number],
    options?: Record<string, unknown>
  ) => LeafletCircleMarker;
}

declare global {
  interface Window {
    L?: LeafletGlobal;
  }
}

const LEAFLET_CSS_ID = "frostbyte-leaflet-css";
const LEAFLET_JS_ID = "frostbyte-leaflet-js";
const LEAFLET_CSS_URL = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
const LEAFLET_JS_URL = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";

// UK center fallback
const DEFAULT_CENTER: [number, number] = [52.3555, -1.1743];
const DEFAULT_ZOOM = 6;

function loadLeaflet(): Promise<LeafletGlobal> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Map can only be loaded in the browser."));
      return;
    }

    if (!document.getElementById(LEAFLET_CSS_ID)) {
      const link = document.createElement("link");
      link.id = LEAFLET_CSS_ID;
      link.rel = "stylesheet";
      link.href = LEAFLET_CSS_URL;
      document.head.appendChild(link);
    }

    if (window.L) {
      resolve(window.L);
      return;
    }

    const existingScript = document.getElementById(LEAFLET_JS_ID) as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener("load", () => {
        if (window.L) resolve(window.L);
        else reject(new Error("Leaflet failed to initialize."));
      });
      existingScript.addEventListener("error", () => {
        reject(new Error("Failed to load map library."));
      });
      return;
    }

    const script = document.createElement("script");
    script.id = LEAFLET_JS_ID;
    script.src = LEAFLET_JS_URL;
    script.async = true;
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error("Leaflet failed to initialize."));
    };
    script.onerror = () => reject(new Error("Failed to load map library."));
    document.head.appendChild(script);
  });
}

export function What3WordsPicker({ value, onChange, id = "delivery-w3w" }: What3WordsPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletCircleMarker | null>(null);
  const skipNextSuggestRef = useRef(false);

  const [suggestions, setSuggestions] = useState<W3WSuggestion[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);

  const [showMap, setShowMap] = useState(false);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapConverting, setMapConverting] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapMeta, setMapMeta] = useState<{
    words: string;
    nearestPlace?: string;
    country?: string;
  } | null>(null);

  const trimmedValue = value.trim();
  const hasValue = trimmedValue.length > 0;
  const isValid = hasValue && isValidWhat3Words(trimmedValue);
  const normalized = isValid ? normalizeWhat3Words(trimmedValue) : null;

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Debounced autosuggest query
  useEffect(() => {
    if (skipNextSuggestRef.current) {
      skipNextSuggestRef.current = false;
      return;
    }

    const cleaned = value.trim().replace(/^\/+/, "");
    if (cleaned.length < 3 || apiConfigured === false) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSuggesting(true);
      try {
        const res = await fetch(
          `/api/w3w/autosuggest?input=${encodeURIComponent(cleaned)}`,
          { signal: controller.signal }
        );
        const data = (await res.json()) as {
          configured?: boolean;
          suggestions?: W3WSuggestion[];
        };

        if (data.configured === false) {
          setApiConfigured(false);
          setSuggestions([]);
          setDropdownOpen(false);
          return;
        }

        setApiConfigured(true);
        const list = Array.isArray(data.suggestions) ? data.suggestions : [];
        setSuggestions(list);
        setActiveIndex(-1);
        setDropdownOpen(list.length > 0);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSuggestions([]);
          setDropdownOpen(false);
        }
      } finally {
        setIsSuggesting(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, apiConfigured]);

  // Initialize / tear down interactive OpenStreetMap Leaflet map when toggled
  useEffect(() => {
    if (!showMap) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
      return;
    }

    let cancelled = false;

    loadLeaflet()
      .then(async (L) => {
        if (cancelled || !mapContainerRef.current) return;

        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
          markerRef.current = null;
        }

        const map = L.map(mapContainerRef.current, {
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }).addTo(map);

        mapInstanceRef.current = map;

        const placeMarker = (lat: number, lng: number) => {
          if (markerRef.current) {
            markerRef.current.setLatLng([lat, lng]);
          } else {
            markerRef.current = L.circleMarker([lat, lng], {
              radius: 8,
              color: "#dc2626",
              fillColor: "#ef4444",
              fillOpacity: 0.85,
              weight: 2,
            }).addTo(map);
          }
        };

        // If a valid 3-word address is already entered, try centering the map on it
        if (normalized && apiConfigured !== false) {
          try {
            const res = await fetch(
              `/api/w3w/convert?words=${encodeURIComponent(normalized)}`
            );
            const data = (await res.json()) as {
              configured?: boolean;
              coordinates?: { lat: number; lng: number };
              words?: string;
              nearestPlace?: string;
              country?: string;
            };
            if (data.configured === false) {
              setApiConfigured(false);
            } else if (!cancelled && data.coordinates) {
              map.setView([data.coordinates.lat, data.coordinates.lng], 16);
              placeMarker(data.coordinates.lat, data.coordinates.lng);
              setMapMeta({
                words: data.words ?? normalized,
                nearestPlace: data.nearestPlace,
                country: data.country,
              });
            }
          } catch {
            // Non-fatal: keep default UK view
          }
        }

        map.on("click", async (e) => {
          const { lat, lng } = e.latlng;
          placeMarker(lat, lng);
          setMapConverting(true);
          setMapError(null);

          try {
            const res = await fetch(
              `/api/w3w/convert?lat=${encodeURIComponent(lat.toFixed(6))}&lng=${encodeURIComponent(
                lng.toFixed(6)
              )}`
            );
            const data = (await res.json()) as {
              configured?: boolean;
              words?: string;
              nearestPlace?: string;
              country?: string;
              error?: string;
            };

            if (data.configured === false) {
              setApiConfigured(false);
              setMapError(
                "what3words lookup is not configured on this server. You can still type a ///word.word.word address above."
              );
              return;
            }

            if (!res.ok || !data.words) {
              setMapError(data.error ?? "Unable to resolve what3words address for this spot.");
              return;
            }

            setApiConfigured(true);
            skipNextSuggestRef.current = true;
            onChange(`///${data.words}`);
            setDropdownOpen(false);
            setMapMeta({
              words: data.words,
              nearestPlace: data.nearestPlace,
              country: data.country,
            });
          } catch {
            setMapError("Network error while converting map location.");
          } finally {
            setMapConverting(false);
          }
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setMapError(err instanceof Error ? err.message : "Failed to load interactive map.");
        }
      })
      .finally(() => {
        if (!cancelled) setMapLoading(false);
      });

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMap]);

  const handleSelectSuggestion = (suggestion: W3WSuggestion) => {
    skipNextSuggestRef.current = true;
    onChange(`///${suggestion.words}`);
    setDropdownOpen(false);
    setMapMeta({
      words: suggestion.words,
      nearestPlace: suggestion.nearestPlace,
      country: suggestion.country,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeIndex]);
    } else if (e.key === "Escape") {
      setDropdownOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-3 text-xs font-bold text-red-600 select-none">
              {"///"}
            </span>
            <input
              id={id}
              type="text"
              value={value}
              onChange={(e) => {
                const nextVal = e.target.value;
                onChange(nextVal);
                if (nextVal.trim().replace(/^\/+/, "").length < 3) {
                  setSuggestions([]);
                  setDropdownOpen(false);
                  setIsSuggesting(false);
                }
              }}
              onFocus={() => {
                if (suggestions.length > 0) setDropdownOpen(true);
              }}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              spellCheck={false}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={dropdownOpen}
              aria-controls={`${id}-listbox`}
              className="w-full rounded-xl border border-slate-300 bg-white pl-8 pr-9 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none focus:ring-2 focus:ring-[#12458D]/20"
            />
            <div className="pointer-events-none absolute right-3 flex items-center">
              {isSuggesting ? (
                <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
              ) : isValid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : hasValue ? (
                <AlertCircle className="w-4 h-4 text-red-500" />
              ) : null}
            </div>
          </div>

          {dropdownOpen && suggestions.length > 0 && (
            <ul
              id={`${id}-listbox`}
              role="listbox"
              className="absolute z-30 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100"
            >
              {suggestions.map((item, idx) => (
                <li key={item.words} role="option" aria-selected={idx === activeIndex}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectSuggestion(item);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${
                      idx === activeIndex ? "bg-slate-100" : "hover:bg-slate-50"
                    }`}
                  >
                    <MapPin className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        <span className="text-red-600">{"///"}</span>
                        {item.words}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {item.nearestPlace}
                        {item.country ? `, ${item.country}` : ""}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setShowMap((prev) => {
              const next = !prev;
              if (next) {
                setMapLoading(true);
                setMapError(null);
              }
              return next;
            });
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
        >
          {showMap ? (
            <>
              <X className="w-3.5 h-3.5" />
              Hide Map
            </>
          ) : (
            <>
              <MapIcon className="w-3.5 h-3.5 text-[#12458D]" />
              Pick on Map
            </>
          )}
        </button>
      </div>

      {hasValue && !isValid && (
        <p className="text-xs text-red-600">
          what3words address must be in the format {"///"}word.word.word (3 words separated by dots).
        </p>
      )}

      {isValid && normalized && (
        <p className="text-xs text-emerald-700 font-medium">
          Valid what3words address: {"///"}{normalized}
        </p>
      )}

      {showMap && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 bg-white text-xs text-slate-600">
            <span>Click anywhere on the map to pin the exact drop-off location.</span>
            {mapConverting && (
              <span className="inline-flex items-center gap-1 text-[#12458D] font-medium">
                <Loader2 className="w-3 h-3 animate-spin" />
                Resolving...
              </span>
            )}
          </div>

          <div className="relative h-64 w-full bg-slate-100">
            <div ref={mapContainerRef} className="h-full w-full z-0" />
            {mapLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/80 text-xs text-slate-600 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#12458D]" />
                Loading OpenStreetMap...
              </div>
            )}
          </div>

          {(mapError || mapMeta) && (
            <div className="px-3 py-2 border-t border-slate-200 bg-white text-xs">
              {mapError ? (
                <p className="text-amber-700">{mapError}</p>
              ) : mapMeta ? (
                <p className="text-slate-700">
                  Selected:{" "}
                  <span className="font-semibold text-slate-900">
                    {"///"}{mapMeta.words}
                  </span>
                  {mapMeta.nearestPlace ? ` — ${mapMeta.nearestPlace}` : ""}
                  {mapMeta.country ? `, ${mapMeta.country}` : ""}
                </p>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
