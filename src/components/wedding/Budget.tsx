/** Coordinate the budget, supplier directory and booking list. The editor is shared by all three pages. */
import SupplierList from "./SupplierList";
import BudgetAnalysis from "./budget/BudgetAnalysis";
import BudgetCategories from "./budget/BudgetCategories";
import BudgetOverview from "./budget/BudgetOverview";
import CostEditor from "./budget/CostEditor";
import SupplierSearch from "./budget/SupplierSearch";
import { useBudget, type BudgetProps } from "./budget/useBudget";
export default function Budget(props: BudgetProps) {
  const { w, busy, save, suppliers, market, finding, findPage, go } = props;
  const model = useBudget(props);
  const { guestCount, edit, notice, openEditor, add } = model;
  return (
    <>
      {!suppliers && <BudgetOverview {...props} {...model} />}
      {notice && (
        <p role="status" className="rounded-xl bg-gold-100 p-4">
          {notice}
        </p>
      )}
      {edit && <CostEditor {...model} busy={busy} edit={edit} />}
      {!suppliers ? (
        <>
          <BudgetCategories {...props} {...model} />
          <details
            className="space-y-3"
            onToggle={(e) => {
              if (!e.currentTarget.open) model.setSimulatedCount(null);
            }}
          >
            <summary className="cursor-pointer font-medium py-2">
              Analyse, sparing og Excel
            </summary>
            <BudgetAnalysis {...props} {...model} />
          </details>
          <div className="flex items-center gap-4">
            {props.offers && (
              <button className="secondary" onClick={props.offers}>
                Mine tilbud →
              </button>
            )}
            <button className="minor" onClick={go}>
              Mine leverandører →
            </button>
          </div>
        </>
      ) : !finding ? (
        <SupplierList
          requests={props.requests}
          {...{ w, n: guestCount, busy, save, market, findPage, go }}
          edit={(index, q) => openEditor({ mode: "quote", index, q })}
          add={(kind) => add({ name: "", kind })}
        />
      ) : (
        <SupplierSearch {...props} {...model} />
      )}
    </>
  );
}
