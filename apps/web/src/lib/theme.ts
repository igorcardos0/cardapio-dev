import type { CSSProperties } from "react";
import { themeVars } from "@cardapio/shared/theme";
import { temaCompleto, TEMA_EXTRAS_PADRAO } from "@cardapio/shared/defaults";
import type { Tema } from "@/lib/types";

export {
  mix,
  luminance,
  contrastRatio,
  bestForeground,
  alpha,
  FONTES,
  themeVars,
  applyThemeToBody,
  themeWarnings,
  PALETAS_SUGERIDAS,
  logoSvgDataUrl,
  isGeneratedLogo,
} from "@cardapio/shared/theme";

/** CSS vars do tema do restaurante, prontas para `style={}` */
export const themeStyle = (t: Tema) => themeVars(t) as CSSProperties;

export { temaCompleto, TEMA_EXTRAS_PADRAO };

/** tema com todas as opções avançadas preenchidas pelos padrões (= visual original) */
export type TemaCompleto = ReturnType<typeof temaCompleto>;
