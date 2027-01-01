"use client";

import { SearchIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "~/components/ui/combobox";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { cn } from "~/lib/utils";
import { api, type RouterOutputs } from "~/trpc/react";

import { useAdminParams } from "./use-admin-params";

const FIELD = "h-9 min-h-9 text-meta md:text-meta shadow-none";
const ANY = "any";

function useDebounced(value: string, delay = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** Types into `?q=`. */
export function SearchFilter({ label }: { label: string }) {
  const { get, update } = useAdminParams();
  const inUrl = get("q") ?? "";
  const [text, setText] = useState(inUrl);
  const settled = useDebounced(text);
  const written = useRef(inUrl);

  useEffect(() => {
    if (settled.trim() !== written.current) {
      written.current = settled.trim();
      update({ q: settled.trim(), page: undefined }, { replace: true });
    }
  }, [settled, update]);

  useEffect(() => {
    if (inUrl !== written.current) {
      written.current = inUrl;
      setText(inUrl);
    }
  }, [inUrl]);

  return (
    <div className="relative w-72">
      <SearchIcon
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute start-2.5 top-2.5 size-4"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        maxLength={100}
        onChange={(event) => setText(event.target.value)}
        className={cn(FIELD, "ps-8")}
      />
    </div>
  );
}

export function FilterSelect<T extends string>({
  label,
  any,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  /** What no choice reads as. Left out, one is always chosen. */
  any?: string;
  value: T | undefined;
  options: Partial<Record<T, string>>;
  onChange: (value: T | undefined) => void;
  className?: string;
}) {
  return (
    <Select
      value={value ?? ANY}
      onValueChange={(next) => onChange(next === ANY ? undefined : (next as T))}
    >
      <SelectTrigger
        aria-label={label}
        className={cn(
          FIELD,
          "data-[size=default]:h-9 data-[size=default]:min-h-9",
          className,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="shadow-none">
        {any ? <SelectItem value={ANY}>{any}</SelectItem> : null}
        {Object.entries<string | undefined>(options).map(([key, text]) => (
          <SelectItem key={key} value={key}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Reads and writes one of a fixed set of values in the URL. */
export function UrlSelect<T extends string>({
  name,
  label,
  any,
  options,
}: {
  name: string;
  label: string;
  any: string;
  options: Partial<Record<T, string>>;
}) {
  const { oneOf, update } = useAdminParams();
  return (
    <FilterSelect
      label={label}
      any={any}
      value={oneOf(name, Object.keys(options) as T[])}
      options={options}
      onChange={(next) => update({ [name]: next, page: undefined })}
    />
  );
}

/** `?from=` and `?to=`, both days included. */
export function DayRangeFilter({ label }: { label: string }) {
  const { day, update } = useAdminParams();
  const field = (name: "from" | "to", text: string) => (
    <label className="text-meta text-muted-foreground flex items-center gap-2">
      {text}
      <Input
        type="date"
        aria-label={`${label}, ${text.toLowerCase()}`}
        value={day(name) ?? ""}
        onChange={(event) =>
          update({ [name]: event.target.value, page: undefined })
        }
        className={cn(FIELD, "text-ink w-36")}
      />
    </label>
  );
  return (
    <div className="flex items-center gap-2">
      {field("from", "From")}
      {field("to", "To")}
    </div>
  );
}

type Found = RouterOutputs["admin"]["search"][number];

/** Picks one player or Group by name into the URL. */
export function LookupFilter({
  kind,
  name,
  label,
}: {
  kind: "player" | "group";
  name: string;
  label: string;
}) {
  const { get, update } = useAdminParams();
  const id = get(name);
  const [text, setText] = useState("");
  const query = useDebounced(text);
  const chosen = api.admin.search.useQuery(
    { kind, ids: id ? [id] : [] },
    { enabled: Boolean(id) },
  );
  const found = api.admin.search.useQuery(
    { kind, q: query },
    { enabled: query.trim().length > 0 },
  );
  const value = id ? (chosen.data?.[0] ?? null) : null;
  const items: Found[] = found.data ?? [];

  useEffect(() => {
    setText(value?.name ?? "");
  }, [value?.name]);

  return (
    <Combobox
      items={items}
      filteredItems={items}
      filter={null}
      value={value}
      inputValue={text}
      itemToStringLabel={(item: Found) => item.name}
      itemToStringValue={(item: Found) => item.id}
      isItemEqualToValue={(a: Found, b: Found) => a.id === b.id}
      onInputValueChange={setText}
      onValueChange={(next: Found | null) =>
        update({ [name]: next?.id, page: undefined })
      }
    >
      <ComboboxInput
        aria-label={label}
        placeholder={label}
        showTrigger={false}
        showClear={Boolean(id)}
        className={cn(FIELD, "[&_input]:text-meta w-48")}
      />
      <ComboboxContent className="shadow-none">
        <ComboboxEmpty>
          {query.trim() === ""
            ? "Type a name"
            : found.isPending
              ? "Searching…"
              : "No match"}
        </ComboboxEmpty>
        <ComboboxList>
          {(item: Found) => (
            <ComboboxItem key={item.id} value={item}>
              <span className="min-w-0">
                <span className="block truncate">{item.name}</span>
                {item.detail ? (
                  <span className="text-eyebrow text-muted-foreground block truncate">
                    {item.detail}
                  </span>
                ) : null}
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export function FilterBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">{children}</div>
  );
}
