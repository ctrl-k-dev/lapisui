import type { ComponentDoc } from "./types"

import { accordionDoc } from "./components/accordion"
import { alertDoc } from "./components/alert"
import { alertDialogDoc } from "./components/alert-dialog"
import { avatarDoc } from "./components/avatar"
import { badgeDoc } from "./components/badge"
import { breadcrumbDoc } from "./components/breadcrumb"
import { buttonDoc } from "./components/button"
import { buttonGroupDoc } from "./components/button-group"
import { cardDoc } from "./components/card"
import { chartDoc } from "./components/chart"
import { checkboxDoc } from "./components/checkbox"
import { collapsibleDoc } from "./components/collapsible"
import { comboboxDoc } from "./components/combobox"
import { commandDoc } from "./components/command"
import { dialogDoc } from "./components/dialog"
import { dropdownMenuDoc } from "./components/dropdown-menu"
import { emptyDoc } from "./components/empty"
import { fieldDoc } from "./components/field"
import { formDoc } from "./components/form"
import { inputDoc } from "./components/input"
import { inputGroupDoc } from "./components/input-group"
import { kbdDoc } from "./components/kbd"
import { labelDoc } from "./components/label"
import { popoverDoc } from "./components/popover"
import { progressDoc } from "./components/progress"
import { radioGroupDoc } from "./components/radio-group"
import { scrollAreaDoc } from "./components/scroll-area"
import { selectDoc } from "./components/select"
import { separatorDoc } from "./components/separator"
import { sheetDoc } from "./components/sheet"
import { skeletonDoc } from "./components/skeleton"
import { sliderDoc } from "./components/slider"
import { spinnerDoc } from "./components/spinner"
import { switchDoc } from "./components/switch"
import { tableDoc } from "./components/table"
import { tabsDoc } from "./components/tabs"
import { textareaDoc } from "./components/textarea"
import { toastDoc } from "./components/toast"
import { toggleDoc } from "./components/toggle"
import { toggleGroupDoc } from "./components/toggle-group"
import { tooltipDoc } from "./components/tooltip"

/** Every documented component, sorted by name. */
export const registry: ComponentDoc[] = [
  accordionDoc,
  alertDoc,
  alertDialogDoc,
  avatarDoc,
  badgeDoc,
  breadcrumbDoc,
  buttonDoc,
  buttonGroupDoc,
  cardDoc,
  chartDoc,
  checkboxDoc,
  collapsibleDoc,
  comboboxDoc,
  commandDoc,
  dialogDoc,
  dropdownMenuDoc,
  emptyDoc,
  fieldDoc,
  formDoc,
  inputDoc,
  inputGroupDoc,
  kbdDoc,
  labelDoc,
  popoverDoc,
  progressDoc,
  radioGroupDoc,
  scrollAreaDoc,
  selectDoc,
  separatorDoc,
  sheetDoc,
  skeletonDoc,
  sliderDoc,
  spinnerDoc,
  switchDoc,
  tableDoc,
  tabsDoc,
  textareaDoc,
  toastDoc,
  toggleDoc,
  toggleGroupDoc,
  tooltipDoc,
].sort((a, b) => a.name.localeCompare(b.name))

const bySlug = new Map(registry.map((doc) => [doc.slug, doc]))

export function getComponent(slug: string | undefined): ComponentDoc | undefined {
  return slug ? bySlug.get(slug) : undefined
}

export function getScenario(doc: ComponentDoc, scenarioId: string | null | undefined) {
  return doc.scenarios.find((scenario) => scenario.id === scenarioId)
}

export type { ComponentDoc, Control, ControlValues, Scenario, Category } from "./types"
export { CATEGORIES } from "./types"
