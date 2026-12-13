import {
  infiniteQueryOptions,
  useMutation,
  useQueryClient,
  useSuspenseInfiniteQuery,
} from "@tanstack/react-query";
import {
  createFileRoute,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { BrandLockup } from "@/components/brand-lockup";
import { supabase } from "@/integrations/supabase/client";
import { entriesToCsv, type CsvEntry } from "@/lib/csv";
import { deliverFile } from "@/lib/download";
import { exportEntriesPage, getAdminEntries } from "@/lib/spins.functions";

const adminEntriesQuery = infiniteQueryOptions({
  queryKey: ["admin", "entries"],
  queryFn: ({ pageParam }) => getAdminEntries({ data: { page: pageParam } }),
  initialPageParam: 0,
  getNextPageParam: (lastPage) => (lastPage.ok ? (lastPage.nextPage ?? undefined) : undefined),
});

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Staff dashboard — Lucky Lab Wheel" },
      { name: "description", content: "Private staff view of saved Lucky Lab Wheel prizes." },
      { property: "og:title", content: "Staff dashboard — Lucky Lab Wheel" },
      {
        property: "og:description",
        content: "Private staff view of saved Lucky Lab Wheel prizes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureInfiniteQueryData(adminEntriesQuery),
  component: AdminDashboard,
  errorComponent: AdminError,
  notFoundComponent: () => <p className="p-8">Dashboard page not found.</p>,
});

function AdminError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <section className="max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-[var(--shadow-soft)]">
        <h1 className="text-2xl font-bold">The dashboard couldn’t load</h1>
        <p className="mt-3 text-muted-foreground">Please try again.</p>
        <button
          className="mt-6 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
      </section>
    </main>
  );
}

function AdminDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const exportPage = useServerFn(exportEntriesPage);
  const { data, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useSuspenseInfiniteQuery(adminEntriesQuery);
  const [password, setPassword] = useState("");
  const [exportBlob, setExportBlob] = useState<Blob | null>(null);
  const [exportMessage, setExportMessage] = useState("");

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const firstPage = data.pages[0];
  const entries = data.pages.flatMap((page) => (page.ok ? page.entries : []));

  const exportMutation = useMutation({
    mutationFn: async (submittedPassword: string) => {
      const allEntries: CsvEntry[] = [];
      let page = 0;
      while (true) {
        const response = await exportPage({ data: { password: submittedPassword, page } });
        if (!response.ok) throw new Error(response.reason);
        allEntries.push(...response.entries);
        if (response.nextPage === null) break;
        page = response.nextPage;
      }
      return new Blob(["\uFEFF" + entriesToCsv(allEntries)], { type: "text/csv;charset=utf-8" });
    },
    onSuccess: (blob) => {
      setExportBlob(blob);
      setExportMessage("Your CSV is ready to download.");
    },
    onError: (error) => {
      setExportBlob(null);
      setExportMessage(
        error.message === "password"
          ? "The export password is incorrect."
          : error.message === "forbidden"
            ? "Staff access is required."
            : "The export couldn’t be prepared. Please try again.",
      );
    },
  });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  if (!firstPage) return null;

  return (
    <main className="min-h-screen bg-background px-4 py-7 sm:px-6 sm:py-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
          <BrandLockup />
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="rounded-xl border border-input/30 px-5 py-2.5 font-semibold text-brand-navy"
          >
            Sign out
          </button>
        </div>

        <header>
          <h1 className="text-3xl font-bold text-brand-navy sm:text-4xl">Staff dashboard</h1>
          <p className="mt-2 text-muted-foreground">Saved prizes, newest first.</p>
        </header>

        {!firstPage.ok ? (
          <section className="rounded-3xl border border-border bg-card p-8 shadow-[var(--shadow-soft)]">
            <h2 className="text-xl font-semibold">Staff access required</h2>
            <p className="mt-2 text-muted-foreground">
              This account is signed in but has not been assigned the staff role.
            </p>
          </section>
        ) : (
          <>
            <section className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
                <p className="text-sm font-semibold text-muted-foreground">Total entries</p>
                <p className="mt-2 text-4xl font-bold text-brand-blue">{firstPage.total}</p>
              </div>
              <form
                className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
                onSubmit={(event) => {
                  event.preventDefault();
                  setExportMessage("");
                  setExportBlob(null);
                  exportMutation.mutate(password);
                }}
              >
                <label htmlFor="export-password" className="text-sm font-semibold">
                  Staff export password
                </label>
                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  <input
                    id="export-password"
                    type="password"
                    required
                    maxLength={200}
                    autoComplete="off"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setExportBlob(null);
                      setExportMessage("");
                    }}
                    className="min-w-0 flex-1 rounded-xl border border-input/30 bg-background px-4 py-3"
                  />
                  <button
                    disabled={exportMutation.isPending || !password}
                    className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-60"
                  >
                    {exportMutation.isPending ? "Preparing…" : "Export CSV"}
                  </button>
                </div>
                {exportMessage && <p className="mt-3 text-sm text-brand-navy">{exportMessage}</p>}
                {exportBlob && (
                  <button
                    type="button"
                    className="mt-3 rounded-xl bg-secondary px-5 py-3 font-semibold text-secondary-foreground"
                    onClick={() => void deliverFile(exportBlob, "lucky-lab-entries.csv")}
                  >
                    Download CSV
                  </button>
                )}
              </form>
            </section>

            <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-[var(--shadow-soft)]">
              <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-5">
                <h2 className="text-xl font-semibold">All saved entries</h2>
                {isFetchingNextPage && (
                  <span className="text-sm text-muted-foreground">Loading…</span>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <caption className="sr-only">Saved prize entries, newest first</caption>
                  <thead className="bg-secondary text-sm text-secondary-foreground">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Name</th>
                      <th className="px-6 py-4 font-semibold">Mobile number</th>
                      <th className="px-6 py-4 font-semibold">Prize</th>
                      <th className="px-6 py-4 font-semibold">Created date and time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.id} className="border-t border-border">
                        <td className="px-6 py-4">{entry.name}</td>
                        <td className="px-6 py-4">{entry.phone}</td>
                        <td className="px-6 py-4 font-semibold text-brand-blue">{entry.prize}</td>
                        <td className="px-6 py-4 text-muted-foreground">
                          {new Intl.DateTimeFormat("en-GB", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(entry.created_at))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {entries.length === 0 && (
                <p className="px-6 py-10 text-center text-muted-foreground">
                  No saved entries yet.
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
