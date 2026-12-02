"use client";

import type { RefObject } from "react";
import { useActionState, useEffect, useRef } from "react";
import { createBudgetTransactionAction } from "@/app/budget/actions";
import { initialBudgetTransactionActionState } from "@/app/budget/budget-transaction-action-state";

export type QuickAddTransactionData = Readonly<{
  currentPeriod:
    | Readonly<{
        id: string;
        monthStart: string;
        currencyCode: string;
      }>
    | undefined;
  categories: readonly Readonly<{
    id: string;
    name: string;
    type: "INCOME" | "EXPENSE" | "SAVINGS" | "DEBT_PAYMENT";
  }>[];
}>;

export function QuickAddTransactionForm({
  amountInputRef,
  onSuccess,
  quickAdd,
}: {
  readonly amountInputRef: RefObject<HTMLInputElement | null>;
  readonly onSuccess: () => void;
  readonly quickAdd: QuickAddTransactionData;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(
    createBudgetTransactionAction,
    initialBudgetTransactionActionState,
  );
  const { categories, currentPeriod } = quickAdd;

  useEffect(() => {
    if (state.status !== "success") return;

    formRef.current?.reset();
    onSuccess();
  }, [onSuccess, state.status]);

  if (!currentPeriod) {
    return (
      <p className="quick-add-recovery" role="status">
        Crea o abre un periodo mensual en <a href="/budget">Presupuesto</a> antes de registrar una
        transacción.
      </p>
    );
  }

  if (categories.length === 0) {
    return (
      <p className="quick-add-recovery" role="status">
        Crea una categoría activa en <a href="/budget">Presupuesto</a> antes de registrar una
        transacción.
      </p>
    );
  }

  const monthEnd = endOfMonthDate(currentPeriod.monthStart);

  return (
    <form ref={formRef} className="quick-add-form" action={action}>
      <input type="hidden" name="periodId" value={currentPeriod.id} />
      {state.fieldErrors?.periodId ? (
        <p id="quick-add-period-error" className="field-error" role="alert">
          {state.fieldErrors.periodId} Revisa <a href="/budget">Presupuesto</a> para elegir otro periodo.
        </p>
      ) : null}

      <label htmlFor="quick-add-amount">Monto</label>
      <div className="amount-field">
        <span aria-hidden="true">$</span>
        <input
          id="quick-add-amount"
          name="amount"
          aria-describedby="quick-add-amount-help quick-add-amount-error"
          aria-invalid={Boolean(state.fieldErrors?.amount)}
          inputMode="decimal"
          pattern="0|[1-9][0-9]*(\.[0-9]+)?"
          placeholder="Ej. 1500.50"
          ref={amountInputRef}
          required
          type="text"
        />
      </div>
      <p id="quick-add-amount-help" className="field-help">
        Escribe el monto sin separadores de miles.
      </p>
      <p id="quick-add-amount-error" className="field-error" role="alert">
        {state.fieldErrors?.amount ?? ""}
      </p>

      <label htmlFor="quick-add-category">Categoría</label>
      <select
        id="quick-add-category"
        name="categoryId"
        aria-describedby="quick-add-category-error"
        aria-invalid={Boolean(state.fieldErrors?.categoryId)}
        defaultValue={categories[0]?.id}
        disabled={pending}
        required
      >
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name} · {formatCategoryTypeLabel(category.type)}
          </option>
        ))}
      </select>
      <p id="quick-add-category-error" className="field-error" role="alert">
        {state.fieldErrors?.categoryId ?? ""}
      </p>

      <label htmlFor="quick-add-occurred-on">Fecha</label>
      <input
        id="quick-add-occurred-on"
        name="occurredOn"
        aria-describedby="quick-add-occurred-on-error"
        aria-invalid={Boolean(state.fieldErrors?.occurredOn)}
        defaultValue={currentPeriod.monthStart}
        disabled={pending}
        max={monthEnd}
        min={currentPeriod.monthStart}
        required
        type="date"
      />
      <p id="quick-add-occurred-on-error" className="field-error" role="alert">
        {state.fieldErrors?.occurredOn ?? ""}
      </p>

      <label htmlFor="quick-add-description">Descripción</label>
      <input
        id="quick-add-description"
        name="description"
        aria-describedby="quick-add-description-error"
        aria-invalid={Boolean(state.fieldErrors?.description)}
        disabled={pending}
        maxLength={255}
        placeholder="Ej. Compra semanal"
        required
        type="text"
      />
      <p id="quick-add-description-error" className="field-error" role="alert">
        {state.fieldErrors?.description ?? ""}
      </p>

      <label htmlFor="quick-add-currency">Moneda</label>
      <input
        id="quick-add-currency"
        name="currencyCode"
        aria-describedby="quick-add-currency-error"
        aria-invalid={Boolean(state.fieldErrors?.currencyCode)}
        readOnly
        required
        type="text"
        value={currentPeriod.currencyCode}
      />
      <p id="quick-add-currency-error" className="field-error" role="alert">
        {state.fieldErrors?.currencyCode ?? ""}
      </p>

      {state.message ? (
        <p
          className={`form-feedback form-feedback-${state.status}`}
          role={state.status === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {state.message}
        </p>
      ) : null}

      <button className="primary-button" disabled={pending} type="submit">
        {pending ? "Guardando..." : "Guardar transacción"}
      </button>
    </form>
  );
}

function endOfMonthDate(monthStart: string) {
  const [year, month] = monthStart.split("-").map(Number);
  if (!year || !month) return monthStart;
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

function formatCategoryTypeLabel(type: QuickAddTransactionData["categories"][number]["type"]) {
  switch (type) {
    case "INCOME":
      return "Ingreso";
    case "EXPENSE":
      return "Gasto";
    case "SAVINGS":
      return "Ahorro";
    case "DEBT_PAYMENT":
      return "Pago de deuda";
  }
}
