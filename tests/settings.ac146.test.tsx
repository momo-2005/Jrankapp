import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeLeagueSettings } from "@/components/HomeLeagueSettings";
import { homeLeagueCookie } from "@/lib/homeLeague";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/settings" }));

const settingsPage = await import("@/app/settings/page");

/** jsdom の Cookie を消す */
function clearCookie() {
  document.cookie = "jrank_home_league=; Path=/; Max-Age=0";
}

const group = () => screen.getByRole("radiogroup", { name: "最初に開くリーグ" });
const checked = () => within(group()).getAllByRole("radio").find((r) => (r as HTMLInputElement).checked)?.closest("label")?.textContent;

afterEach(clearCookie);

// AC146：最初に開くリーグの設定
describe("AC146 最初に開くリーグの設定", () => {
  it("設定ページに見出し「最初に開くリーグ」と radiogroup があり、J1・J2・J3 の順。Cookie が無ければ J1", () => {
    render(settingsPage.default());
    expect(screen.getByRole("heading", { level: 2, name: "最初に開くリーグ" })).toBeInTheDocument();
    expect(within(group()).getAllByRole("radio").map((r) => r.closest("label")!.textContent)).toEqual(["J1", "J2", "J3"]);
    expect(checked()).toBe("J1");
  });

  it("「J3」を選ぶと Cookie に jrank_home_league=j3 が入り、J3 が選ばれる", () => {
    render(<HomeLeagueSettings />);
    fireEvent.click(within(group()).getByRole("radio", { name: "J3" }));
    expect(document.cookie).toContain("jrank_home_league=j3");
    expect(checked()).toBe("J3");
  });

  it("書く Cookie は Path=/・Max-Age=31536000・SameSite=Lax（https では Secure）", () => {
    expect(homeLeagueCookie("j3", false)).toBe("jrank_home_league=j3; Path=/; Max-Age=31536000; SameSite=Lax");
    expect(homeLeagueCookie("j2", true)).toBe("jrank_home_league=j2; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
  });

  it("Cookie が j2 なら J2、j9 なら J1 が選ばれた状態で開く", () => {
    document.cookie = "jrank_home_league=j2; Path=/";
    const { unmount } = render(<HomeLeagueSettings />);
    expect(checked()).toBe("J2");
    unmount();
    document.cookie = "jrank_home_league=j9; Path=/";
    render(<HomeLeagueSettings />);
    expect(checked()).toBe("J1");
  });
});
