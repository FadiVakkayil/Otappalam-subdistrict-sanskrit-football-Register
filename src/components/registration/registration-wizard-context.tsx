"use client";

import React, {
  createContext,
  useContext,
  useCallback,
  useSyncExternalStore,
} from "react";
import type { TournamentCategory } from "@/lib/types/database";
import {
  MAX_SUBSTITUTES_COUNT,
  STARTING_PLAYERS_COUNT,
} from "@/lib/constants/schools";

export type FormSubStep = "school" | "starting" | "substitutes";

export interface DraftPlayer {
  name: string;
  class: string; // "" until selected, or "5".."10"
  division: string;
  register_number: string;
  player_type: "starting" | "substitute";
}

export interface RegistrationDraft {
  category: TournamentCategory | null;
  school_id: string;
  school_name: string;
  escorting_teacher_name: string;
  escorting_teacher_phone: string;
  starting_players: DraftPlayer[];
  substitute_players: DraftPlayer[];
  final_confirmation: boolean;
  activeSubStep: FormSubStep;
}

const DRAFT_STORAGE_KEY = "sft_registration_draft_v1";

export function createEmptyStarter(): DraftPlayer {
  return {
    name: "",
    class: "",
    division: "",
    register_number: "",
    player_type: "starting",
  };
}

export function createEmptySub(): DraftPlayer {
  return {
    name: "",
    class: "",
    division: "",
    register_number: "",
    player_type: "substitute",
  };
}

function normalizeStarters(list: unknown): DraftPlayer[] {
  const arr = Array.isArray(list) ? list : [];
  return Array.from({ length: STARTING_PLAYERS_COUNT }, (_, idx) => {
    const item = arr[idx] as Partial<DraftPlayer> | undefined;
    return {
      name: typeof item?.name === "string" ? item.name : "",
      class: typeof item?.class === "string" ? item.class : "",
      division: typeof item?.division === "string" ? item.division : "",
      register_number:
        typeof item?.register_number === "string" ? item.register_number : "",
      player_type: "starting",
    };
  });
}

function normalizeSubs(list: unknown): DraftPlayer[] {
  const arr = Array.isArray(list) ? list : [];
  return Array.from({ length: MAX_SUBSTITUTES_COUNT }, (_, idx) => {
    const item = arr[idx] as Partial<DraftPlayer> | undefined;
    return {
      name: typeof item?.name === "string" ? item.name : "",
      class: typeof item?.class === "string" ? item.class : "",
      division: typeof item?.division === "string" ? item.division : "",
      register_number:
        typeof item?.register_number === "string" ? item.register_number : "",
      player_type: "substitute",
    };
  });
}

function createInitialDraft(): RegistrationDraft {
  return {
    category: null,
    school_id: "",
    school_name: "",
    escorting_teacher_name: "",
    escorting_teacher_phone: "",
    starting_players: Array.from(
      { length: STARTING_PLAYERS_COUNT },
      createEmptyStarter
    ),
    substitute_players: Array.from(
      { length: MAX_SUBSTITUTES_COUNT },
      createEmptySub
    ),
    final_confirmation: false,
    activeSubStep: "school",
  };
}

function readDraftFromSession(): RegistrationDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RegistrationDraft>;
    const validSubStep: FormSubStep =
      parsed.activeSubStep === "starting" ||
      parsed.activeSubStep === "substitutes"
        ? parsed.activeSubStep
        : "school";

    return {
      category:
        parsed.category === "UP" || parsed.category === "HS"
          ? parsed.category
          : null,
      school_id: typeof parsed.school_id === "string" ? parsed.school_id : "",
      school_name:
        typeof parsed.school_name === "string" ? parsed.school_name : "",
      escorting_teacher_name:
        typeof parsed.escorting_teacher_name === "string"
          ? parsed.escorting_teacher_name
          : "",
      escorting_teacher_phone:
        typeof parsed.escorting_teacher_phone === "string"
          ? parsed.escorting_teacher_phone
          : "",
      starting_players: normalizeStarters(parsed.starting_players),
      substitute_players: normalizeSubs(parsed.substitute_players),
      final_confirmation: Boolean(parsed.final_confirmation),
      activeSubStep: validSubStep,
    };
  } catch {
    return null;
  }
}

function writeDraftToSession(draft: RegistrationDraft) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

interface WizardContextValue {
  draft: RegistrationDraft;
  isHydrated: boolean;
  setCategory: (category: TournamentCategory) => void;
  setActiveSubStep: (step: FormSubStep) => void;
  updateSchoolInfo: (
    patch: Partial<
      Pick<
        RegistrationDraft,
        | "school_id"
        | "school_name"
        | "escorting_teacher_name"
        | "escorting_teacher_phone"
      >
    >
  ) => void;
  updateStartingPlayer: (index: number, patch: Partial<DraftPlayer>) => void;
  updateSubstitutePlayer: (index: number, patch: Partial<DraftPlayer>) => void;
  clearSubstitute: (index: number) => void;
  setFinalConfirmation: (value: boolean) => void;
  flushDraft: () => void;
  resetDraft: () => void;
}

const RegistrationWizardContext = createContext<WizardContextValue | null>(null);

const INITIAL_DRAFT: RegistrationDraft = createInitialDraft();
let cachedSnapshot: RegistrationDraft = INITIAL_DRAFT;
let storageLoaded = false;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getClientSnapshot(): RegistrationDraft {
  if (!storageLoaded) {
    storageLoaded = true;
    const saved = readDraftFromSession();
    if (saved) {
      cachedSnapshot = saved;
    }
  }
  return cachedSnapshot;
}

function getServerSnapshot(): RegistrationDraft {
  return INITIAL_DRAFT;
}

function commitDraft(updater: (prev: RegistrationDraft) => RegistrationDraft) {
  const prev = getClientSnapshot();
  const next = updater(prev);
  if (next === prev) return;
  cachedSnapshot = next;
  writeDraftToSession(next);
  emitChange();
}

const subscribeNoop = () => () => {};

/**
 * Keeps the non-sensitive in-progress squad draft in a React 19 external store
 * mirrored to tab-scoped sessionStorage (NEVER stores passwords or auth flags,
 * cleared on submit and automatically wiped when the browser tab closes).
 */
export function RegistrationWizardProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const draft = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );
  const isHydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const setCategory = useCallback((category: TournamentCategory) => {
    commitDraft((prev) => {
      if (prev.category === category) return prev;
      // If category was previously null (first load), only assign it without wiping any draft data
      if (prev.category === null) {
        return { ...prev, category };
      }
      // Switching UP <-> HS genuinely changes eligible schools & classes
      return {
        ...prev,
        category,
        school_id: "",
        school_name: "",
        starting_players: prev.starting_players.map((p) => ({
          ...p,
          class: "",
        })),
        substitute_players: prev.substitute_players.map((p) => ({
          ...p,
          class: "",
        })),
        final_confirmation: false,
        activeSubStep: "school",
      };
    });
  }, []);

  const setActiveSubStep = useCallback((step: FormSubStep) => {
    commitDraft((prev) =>
      prev.activeSubStep === step ? prev : { ...prev, activeSubStep: step }
    );
  }, []);

  const updateSchoolInfo = useCallback(
    (
      patch: Partial<
        Pick<
          RegistrationDraft,
          | "school_id"
          | "school_name"
          | "escorting_teacher_name"
          | "escorting_teacher_phone"
        >
      >
    ) => {
      commitDraft((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const updateStartingPlayer = useCallback(
    (index: number, patch: Partial<DraftPlayer>) => {
      commitDraft((prev) => {
        const next = [...prev.starting_players];
        if (!next[index]) return prev;
        next[index] = { ...next[index], ...patch, player_type: "starting" };
        return { ...prev, starting_players: next };
      });
    },
    []
  );

  const updateSubstitutePlayer = useCallback(
    (index: number, patch: Partial<DraftPlayer>) => {
      commitDraft((prev) => {
        const next = [...prev.substitute_players];
        if (!next[index]) return prev;
        next[index] = { ...next[index], ...patch, player_type: "substitute" };
        return { ...prev, substitute_players: next };
      });
    },
    []
  );

  const clearSubstitute = useCallback((index: number) => {
    commitDraft((prev) => {
      const next = [...prev.substitute_players];
      if (!next[index]) return prev;
      next[index] = createEmptySub();
      return { ...prev, substitute_players: next };
    });
  }, []);

  const setFinalConfirmation = useCallback((value: boolean) => {
    commitDraft((prev) => ({ ...prev, final_confirmation: value }));
  }, []);

  const flushDraft = useCallback(() => {
    writeDraftToSession(getClientSnapshot());
  }, []);

  const resetDraft = useCallback(() => {
    cachedSnapshot = createInitialDraft();
    storageLoaded = true;
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    emitChange();
  }, []);

  return (
    <RegistrationWizardContext.Provider
      value={{
        draft,
        isHydrated,
        setCategory,
        setActiveSubStep,
        updateSchoolInfo,
        updateStartingPlayer,
        updateSubstitutePlayer,
        clearSubstitute,
        setFinalConfirmation,
        flushDraft,
        resetDraft,
      }}
    >
      {children}
    </RegistrationWizardContext.Provider>
  );
}

export function useRegistrationWizard() {
  const ctx = useContext(RegistrationWizardContext);
  if (!ctx) {
    throw new Error(
      "useRegistrationWizard must be used within RegistrationWizardProvider"
    );
  }
  return ctx;
}
