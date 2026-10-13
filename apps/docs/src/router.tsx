import { createBrowserRouter } from "react-router"

import { DocsLayout } from "@/layouts/docs-layout"
import { ColorsPage } from "@/pages/colors"
import { ComponentDetailPage } from "@/pages/component-detail"
import { ComponentsPage } from "@/pages/components"
import { HomePage } from "@/pages/home"
import { NotFoundPage } from "@/pages/not-found"
import { PreviewPage } from "@/pages/preview"
import { TypographyPage } from "@/pages/typography"

export const router = createBrowserRouter([
  {
    // Chrome-free scenario renders for visual regression tests.
    path: "/preview/:slug/:scenarioId",
    Component: PreviewPage,
  },
  {
    path: "/",
    Component: DocsLayout,
    children: [
      { index: true, Component: HomePage },
      { path: "foundations/colors", Component: ColorsPage },
      { path: "foundations/typography", Component: TypographyPage },
      { path: "components", Component: ComponentsPage },
      { path: "components/:slug", Component: ComponentDetailPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
])
