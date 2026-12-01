import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppShell } from "@/components/app-shell";

describe("AppShell", () => {
  it("presents an honest empty summary and five primary destinations", () => {
    render(<AppShell />);

    expect(
      screen.getByRole("heading", { name: "Tu dinero, con calma." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Aún no hay un presupuesto activo.")).toBeInTheDocument();

    const navigation = screen.getByRole("navigation", {
      name: "Navegación principal",
    });
    expect(navigation).toHaveTextContent("Dashboard");
    expect(navigation).toHaveTextContent("Presupuesto");
    expect(navigation).toHaveTextContent("Añadir");
    expect(navigation).toHaveTextContent("Deudas");
    expect(navigation).toHaveTextContent("Más");
  });

  it("provides visible sign-in links for desktop and mobile layouts", () => {
    render(<AppShell />);

    const signInLinks = screen.getAllByRole("link", { name: "Iniciar sesión" });

    expect(signInLinks).toHaveLength(2);
    expect(signInLinks[0]).toHaveAttribute("href", "/api/auth/signin");
    expect(signInLinks[0]).toHaveClass("desktop-sign-in-link");
    expect(signInLinks[1]).toHaveAttribute("href", "/api/auth/signin");
    expect(signInLinks[1]).toHaveClass("mobile-sign-in-link");
  });

  it("replaces desktop and mobile sign-in links with the authenticated user's name", () => {
    render(<AppShell viewer={{ name: "María López", email: "maria@example.com" }} />);

    expect(screen.queryAllByRole("link", { name: "Iniciar sesión" })).toHaveLength(0);

    const userIdentities = screen.getAllByText("María López");
    expect(userIdentities).toHaveLength(2);
    expect(userIdentities[0]).toHaveClass("desktop-user-identity");
    expect(userIdentities[1]).toHaveClass("mobile-user-identity");
  });

  it("uses the authenticated user's email when no display name is available", () => {
    render(<AppShell viewer={{ name: "", email: "maria@example.com" }} />);

    expect(screen.queryAllByRole("link", { name: "Iniciar sesión" })).toHaveLength(0);

    const userIdentities = screen.getAllByText("maria@example.com");
    expect(userIdentities).toHaveLength(2);
    expect(userIdentities[0]).toHaveClass("desktop-user-identity");
    expect(userIdentities[1]).toHaveClass("mobile-user-identity");
  });

  it("opens and closes the quick transaction sheet", async () => {
    const user = userEvent.setup();
    render(<AppShell />);

    const [quickAddButton] = screen.getAllByRole("button", {
      name: "Añadir transacción",
    });
    await user.click(quickAddButton);

    const dialog = screen.getByRole("dialog", { name: "Nueva transacción" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByLabelText("Monto")).toHaveAttribute("inputmode", "decimal");
    expect(
      screen.getByRole("button", { name: "Guardar transacción" }),
    ).toBeDisabled();
    expect(screen.getByText("Disponible en una fase posterior.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(dialog).not.toBeInTheDocument();
  });

  it("closes on Escape and restores focus to the exact invoking button", async () => {
    const user = userEvent.setup();
    render(<AppShell />);

    const quickAddButtons = screen.getAllByRole("button", {
      name: "Añadir transacción",
    });
    const invokingButton = quickAddButtons.at(-1)!;
    await user.click(invokingButton);

    expect(screen.getByLabelText("Monto")).toHaveFocus();
    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("dialog", { name: "Nueva transacción" }),
    ).not.toBeInTheDocument();
    expect(invokingButton).toHaveFocus();
  });

  it("traps forward and reverse Tab navigation inside the dialog", async () => {
    const user = userEvent.setup();
    render(<AppShell />);

    const quickAddButtons = screen.getAllByRole("button", {
      name: "Añadir transacción",
    });
    await user.click(quickAddButtons.at(-1)!);

    const amountInput = screen.getByLabelText("Monto");
    const closeButton = screen.getByRole("button", { name: "Cerrar" });
    expect(amountInput).toHaveFocus();

    await user.tab();
    expect(closeButton).toHaveFocus();
    await user.tab({ shift: true });
    expect(amountInput).toHaveFocus();
  });

  it("excludes the page background while the dialog is open", async () => {
    const user = userEvent.setup();
    render(<AppShell />);

    const quickAddButtons = screen.getAllByRole("button", {
      name: "Añadir transacción",
    });
    await user.click(quickAddButtons.at(-1)!);

    const main = screen.getByRole("main", { hidden: true });
    const excludedBackground = main.closest("[inert]");
    expect(excludedBackground).not.toBeNull();
    expect(excludedBackground).toHaveAttribute("aria-hidden", "true");
  });
});
