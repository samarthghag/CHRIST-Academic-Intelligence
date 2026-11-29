import { useEffect, useState } from "react";

export type Profile = { id: number; email: string; role: "admin" | "hod" | "faculty"; department_id: number | null };
export type Offering = { id: number; code: string; subject: string; programme: string; semester: string; section: string; academic_year: string };
export type Assessment = { id: number; name: string; maximum: string; latest_version_id?: number | null };
export type Item = { id: number; [key: string]: unknown };
export type Items<T> = { items: T[]; next_after?: number | null };
export type Api = (path: string, init?: RequestInit) => Promise<Response>;

export function sendJson(method: string, value: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) };
}

export function useResource<T>(api: Api, path: string, revision: string | number = 0) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>({ key: "" });
  const key = `${revision}:${path}`;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    void api(path, { signal: controller.signal }).then(response => response.json()).then(data => {
      if (!controller.signal.aborted) setResult({ key, data });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ key, error: error instanceof Error ? error.message : "Unable to load data." });
    });
    return () => controller.abort();
  }, [api, key, path]);
  return { data: result.key === key ? result.data : undefined, error: result.key === key ? result.error : undefined,
    loading: !!path && result.key !== key };
}

export async function download(api: Api, path: string, filename: string, options?: RequestInit) {
  const response = await api(path, options);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function offeringLabel(offering: Offering) {
  return `${offering.code} · ${offering.subject} · ${offering.programme} · ${offering.semester} ${offering.section} · ${offering.academic_year}`;
}
