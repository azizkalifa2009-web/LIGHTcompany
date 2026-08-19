"use client";

// ============================================================================
// تفضيلات المستخدم المحفوظة في المتصفح: الوضع الداكن وطيّ الشريط الجانبي
// ----------------------------------------------------------------------------
// هذه التفضيلات تعيش خارج React: صنف على <html> وقيمة في localStorage، وكلاهما
// يُضبط قبل تحميل React أصلاً (سكربت منع الوميض في layout.tsx).
//
// لذلك نستخدم useSyncExternalStore لا useState + useEffect. الفرق ليس شكلياً:
// قراءة قيمة خارجية داخل useEffect ثم استدعاء setState تعني رسمة أولى بقيمة
// خاطئة ثم رسمة ثانية تصحّحها — وميض مرئي وتحذير من مدقّق React. أما هنا
// فيقرأ React القيمة الحقيقية مباشرة عند الترطيب.
// ============================================================================

import { useCallback, useSyncExternalStore } from "react";

const THEME_KEY = "light-theme";
const RAIL_KEY = "light-rail";

function createExternalFlag(read: () => boolean) {
  const listeners = new Set<() => void>();
  return {
    subscribe(callback: () => void) {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
    notify() {
      for (const listener of listeners) listener();
    },
    read,
  };
}

// ---------------------------------------------------------------------------
// الوضع الداكن — مصدر الحقيقة هو الصنف على <html>
// ---------------------------------------------------------------------------

const themeFlag = createExternalFlag(() =>
  document.documentElement.classList.contains("dark"),
);

// على الخادم لا يوجد DOM: نفترض الفاتح، وهو الافتراضي في المواصفة.
const themeServerSnapshot = () => false;

export function useDarkMode(): [boolean, () => void] {
  const dark = useSyncExternalStore(
    themeFlag.subscribe,
    themeFlag.read,
    themeServerSnapshot,
  );

  const toggle = useCallback(() => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // التصفح الخاص يمنع التخزين — الوضع يعمل لكنه لا يُحفظ بين الجلسات
    }
    themeFlag.notify();
  }, []);

  return [dark, toggle];
}

// ---------------------------------------------------------------------------
// طيّ الشريط الجانبي
// ---------------------------------------------------------------------------

const railFlag = createExternalFlag(() => {
  try {
    return localStorage.getItem(RAIL_KEY) === "1";
  } catch {
    return false;
  }
});

const railServerSnapshot = () => false;

export function useRailCollapsed(): [boolean, () => void] {
  const collapsed = useSyncExternalStore(
    railFlag.subscribe,
    railFlag.read,
    railServerSnapshot,
  );

  const toggle = useCallback(() => {
    try {
      localStorage.setItem(RAIL_KEY, collapsed ? "0" : "1");
    } catch {
      // تجاهل: الطيّ يعمل لهذه الجلسة فقط
    }
    railFlag.notify();
  }, [collapsed]);

  return [collapsed, toggle];
}
