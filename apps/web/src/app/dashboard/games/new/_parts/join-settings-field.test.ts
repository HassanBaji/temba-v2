import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { JoinSettingsField } from "~/app/dashboard/games/new/_parts/join-settings-field";
import { LocaleProvider } from "~/components/locale-provider";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

function render(
  props: {
    requiresApproval?: boolean;
    isHidden?: boolean;
    canHide?: boolean;
    labelledBy?: string;
  } = {},
  locale: Locale = "en",
) {
  return renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(JoinSettingsField, {
        idPrefix: "game",
        labelledBy: props.labelledBy,
        requiresApproval: props.requiresApproval ?? false,
        onRequiresApproval: () => undefined,
        isHidden: props.isHidden ?? false,
        onIsHidden: () => undefined,
        canHide: props.canHide ?? true,
      }),
    }),
  );
}

function switches(html: string) {
  return html.match(/<button[^>]*role="switch"[^>]*>/g) ?? [];
}

const copy = messagesFor("en").createGame.joinSettings;

describe("JoinSettingsField", () => {
  it("offers both settings, off, each with its help", () => {
    const html = render();
    expect(html).toContain('id="game-join-settings-label"');
    expect(html).toContain('aria-labelledby="game-join-settings-label"');
    expect(html).toContain(copy.title);
    expect(switches(html)).toHaveLength(2);
    for (const tag of switches(html)) {
      expect(tag).toContain('aria-checked="false"');
    }
    for (const text of [copy.approval.label, copy.hidden.label]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('id="game-requires-approval-description"');
    expect(html).toContain('id="game-is-hidden-description"');
  });

  it("shows each switch as it is set", () => {
    const [approval, hidden] = switches(
      render({ requiresApproval: true, isHidden: false }),
    );
    expect(approval).toContain('aria-checked="true"');
    expect(hidden).toContain('aria-checked="false"');
  });

  it("leaves Hidden off a Public Game", () => {
    const html = render({ canHide: false, isHidden: true });
    expect(switches(html)).toHaveLength(1);
    expect(html).toContain(copy.approval.label);
    expect(html).not.toContain(copy.hidden.label);
  });

  it("takes its name from the entry row it sits in", () => {
    const html = render({ labelledBy: "tournament-entry-approval-label" });
    expect(html).not.toContain("game-join-settings-label");
    expect(html).toContain('aria-labelledby="tournament-entry-approval-label"');
  });

  it("speaks Arabic from the catalog", () => {
    const html = render({}, "ar");
    const arabic = messagesFor("ar").createGame.joinSettings;
    expect(html).toContain(arabic.title);
    expect(html).toContain(arabic.approval.label);
    expect(html).toContain(arabic.hidden.label);
    expect(html).not.toContain(copy.approval.label);
  });
});
