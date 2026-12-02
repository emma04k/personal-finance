import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createBudgetTransactionAction: vi.fn(async (
    previousState: unknown,
    formData: FormData,
  ): Promise<{
    status: "success" | "error";
    message: string;
    fieldErrors: Record<string, string>;
  }> => {
    void previousState;
    void formData;
    return {
      status: "success" as const,
      message: "Transacción registrada.",
      fieldErrors: {},
    };
  }),
}));

vi.mock("@/app/budget/actions", () => ({
  createBudgetTransactionAction: mocks.createBudgetTransactionAction,
}));

import { AppShell } from "@/components/app-shell";

const activeQuickAdd = {
  currentPeriod: {
    id: "10000000-0000-0000-0000-000000000001",
    monthStart: "2026-03-01",
    currencyCode: "COP",
  },
  categories: [
    {
      id: "20000000-0000-0000-0000-000000000001",
      name: "Mercado",
      type: "EXPENSE",
    },
  ],
} as const;

describe("AppShell", () => {
  it("hides quick-add for unauthenticated users while preserving the primary navigation", () => {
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
    expect(navigation).not.toHaveTextContent("Añadir");
    expect(navigation).toHaveTextContent("Deudas");
    expect(navigation).toHaveTextContent("Más");
    expect(screen.queryAllByRole("button", { name: "Añadir transacción" })).toHaveLength(0);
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

  it("creates a transaction from the active user's global quick-add sheet and restores focus", async () => {
    const user = userEvent.setup();
    render(
      <AppShell
        quickAdd={activeQuickAdd}
        viewer={{ name: "María López", email: "maria@example.com" }}
      />,
    );

    const [invokingButton] = screen.getAllByRole("button", {
      name: "Añadir transacción",
    });
    await user.click(invokingButton);

    expect(screen.getByRole("dialog", { name: "Nueva transacción" })).toBeInTheDocument();
    expect(screen.getByLabelText("Monto")).toHaveAttribute("name", "amount");
    expect(screen.getByLabelText("Categoría")).toHaveAttribute("name", "categoryId");
    expect(screen.getByLabelText("Fecha")).toHaveValue("2026-03-01");
    expect(screen.getByLabelText("Descripción")).toHaveAttribute("name", "description");
    expect(screen.getByLabelText("Moneda")).toHaveValue("COP");

    await user.type(screen.getByLabelText("Monto"), "1500.50");
    await user.type(screen.getByLabelText("Descripción"), "Compra semanal");
    await user.click(screen.getByRole("button", { name: "Guardar transacción" }));

    await waitFor(() => expect(mocks.createBudgetTransactionAction).toHaveBeenCalledTimes(1));
    const [, formData] = mocks.createBudgetTransactionAction.mock.calls[0];
    expect(Object.fromEntries(formData.entries())).toEqual({
      periodId: "10000000-0000-0000-0000-000000000001",
      categoryId: "20000000-0000-0000-0000-000000000001",
      amount: "1500.50",
      occurredOn: "2026-03-01",
      description: "Compra semanal",
      currencyCode: "COP",
    });
    expect(Object.fromEntries(formData.entries())).not.toHaveProperty("userId");

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Nueva transacción" })).not.toBeInTheDocument();
    });
    expect(invokingButton).toHaveFocus();
  });

  it("keeps server validation errors in the open quick-add sheet", async () => {
    mocks.createBudgetTransactionAction.mockResolvedValueOnce({
      status: "error",
      message: "Usa un monto válido con los decimales permitidos para la moneda.",
      fieldErrors: {
        amount: "Usa un monto válido con los decimales permitidos para la moneda.",
      },
    });
    const user = userEvent.setup();
    render(<AppShell quickAdd={activeQuickAdd} />);

    const [quickAddButton] = screen.getAllByRole("button", { name: "Añadir transacción" });
    await user.click(quickAddButton);
    await user.type(screen.getByLabelText("Monto"), "0");
    await user.type(screen.getByLabelText("Descripción"), "Compra semanal");
    await user.click(screen.getByRole("button", { name: "Guardar transacción" }));

    const amountErrors = await screen.findAllByText(
      "Usa un monto válido con los decimales permitidos para la moneda.",
    );
    const amountError = amountErrors.find((element) => element.id === "quick-add-amount-error");
    expect(amountError).toBeDefined();
    expect(amountError!).toHaveAttribute("role", "alert");
    expect(screen.getByLabelText("Monto")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("dialog", { name: "Nueva transacción" })).toBeInTheDocument();
  });

  it("keeps a stale displayed-period error visible with a Budget recovery link", async () => {
    mocks.createBudgetTransactionAction.mockResolvedValueOnce({
      status: "error",
      message: "Selecciona un periodo propio válido.",
      fieldErrors: {
        periodId: "Selecciona un periodo propio válido.",
      },
    });
    const user = userEvent.setup();
    render(<AppShell quickAdd={activeQuickAdd} />);

    const [quickAddButton] = screen.getAllByRole("button", { name: "Añadir transacción" });
    await user.click(quickAddButton);
    await user.type(screen.getByLabelText("Monto"), "1500.50");
    await user.type(screen.getByLabelText("Descripción"), "Compra semanal");
    await user.click(screen.getByRole("button", { name: "Guardar transacción" }));

    await waitFor(() => {
      expect(document.getElementById("quick-add-period-error")).toBeInTheDocument();
    });
    const periodError = document.getElementById("quick-add-period-error");
    expect(periodError).toHaveTextContent("Selecciona un periodo propio válido.");
    expect(periodError).toHaveAttribute("role", "alert");
    expect(within(periodError!).getByRole("link", { name: "Presupuesto" })).toHaveAttribute(
      "href",
      "/budget",
    );
    expect(screen.getByRole("dialog", { name: "Nueva transacción" })).toBeInTheDocument();
  });

  it("links active users without categories to Budget from the quick-add sheet", async () => {
    const user = userEvent.setup();
    render(
      <AppShell
        quickAdd={{
          currentPeriod: {
            id: "10000000-0000-0000-0000-000000000001",
            monthStart: "2026-03-01",
            currencyCode: "COP",
          },
          categories: [],
        }}
        viewer={{ name: "María López", email: "maria@example.com" }}
      />,
    );

    const [quickAddButton] = screen.getAllByRole("button", { name: "Añadir transacción" });
    await user.click(quickAddButton);

    expect(
      screen.getByText("Crea una categoría activa en", { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Presupuesto" })).toHaveAttribute("href", "/budget");
    expect(screen.queryByRole("button", { name: "Guardar transacción" })).not.toBeInTheDocument();
  });

  it("links active users without a displayed period to Budget from the quick-add sheet", async () => {
    const user = userEvent.setup();
    render(
      <AppShell
        quickAdd={{
          currentPeriod: undefined,
          categories: [
            {
              id: "20000000-0000-0000-0000-000000000001",
              name: "Mercado",
              type: "EXPENSE",
            },
          ],
        }}
        viewer={{ name: "María López", email: "maria@example.com" }}
      />,
    );

    const [quickAddButton] = screen.getAllByRole("button", { name: "Añadir transacción" });
    await user.click(quickAddButton);

    expect(
      screen.getByText("Crea o abre un periodo mensual en", { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Presupuesto" })).toHaveAttribute("href", "/budget");
    expect(screen.queryByRole("button", { name: "Guardar transacción" })).not.toBeInTheDocument();
  });

  it("opens and closes the active user's quick transaction sheet", async () => {
    const user = userEvent.setup();
    render(<AppShell quickAdd={activeQuickAdd} />);

    const [quickAddButton] = screen.getAllByRole("button", {
      name: "Añadir transacción",
    });
    await user.click(quickAddButton);

    const dialog = screen.getByRole("dialog", { name: "Nueva transacción" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByLabelText("Monto")).toHaveAttribute("inputmode", "decimal");
    expect(screen.getByRole("button", { name: "Guardar transacción" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(dialog).not.toBeInTheDocument();
  });

  it("closes on Escape and restores focus to the exact invoking button", async () => {
    const user = userEvent.setup();
    render(<AppShell quickAdd={activeQuickAdd} />);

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
    render(<AppShell quickAdd={activeQuickAdd} />);

    const quickAddButtons = screen.getAllByRole("button", {
      name: "Añadir transacción",
    });
    await user.click(quickAddButtons.at(-1)!);

    const amountInput = screen.getByLabelText("Monto");
    const closeButton = screen.getByRole("button", { name: "Cerrar" });
    expect(amountInput).toHaveFocus();

    await user.tab({ shift: true });
    expect(closeButton).toHaveFocus();
    await user.tab();
    expect(amountInput).toHaveFocus();

    const submitButton = screen.getByRole("button", { name: "Guardar transacción" });
    submitButton.focus();
    await user.tab();
    expect(closeButton).toHaveFocus();
    await user.tab({ shift: true });
    expect(submitButton).toHaveFocus();
  });

  it("excludes the page background while the dialog is open", async () => {
    const user = userEvent.setup();
    render(<AppShell quickAdd={activeQuickAdd} />);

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
