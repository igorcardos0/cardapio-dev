/** Keyframes leves usados nas páginas de marketing (sem mexer no globals.css). */
const CSS = `
@keyframes mk-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-10px) } }
@keyframes mk-rise { from { opacity: 0; transform: translateY(18px) } to { opacity: 1; transform: none } }
@keyframes mk-new-order { 0% { opacity: 0; transform: translateY(-8px) scale(.97) } 12%,100% { opacity: 1; transform: none } }
@keyframes mk-ping { 0% { transform: scale(1); opacity: .7 } 80%,100% { transform: scale(2.2); opacity: 0 } }
@keyframes mk-dash { to { stroke-dashoffset: -24 } }
@keyframes mk-shimmer { from { background-position: 200% 0 } to { background-position: -200% 0 } }
.mk-float { animation: mk-float 7s ease-in-out infinite }
.mk-float-slow { animation: mk-float 9s ease-in-out infinite; animation-delay: -3s }
.mk-rise { animation: mk-rise .8s cubic-bezier(.2,.7,.2,1) both }
.mk-rise-2 { animation: mk-rise .8s .12s cubic-bezier(.2,.7,.2,1) both }
.mk-rise-3 { animation: mk-rise .8s .24s cubic-bezier(.2,.7,.2,1) both }
.mk-rise-4 { animation: mk-rise .9s .36s cubic-bezier(.2,.7,.2,1) both }
.mk-new-order { animation: mk-new-order 6s ease-out infinite }
.mk-ping { animation: mk-ping 1.8s cubic-bezier(0,0,.2,1) infinite }
.mk-dash { stroke-dasharray: 6 6; animation: mk-dash 1.2s linear infinite }
.mk-shimmer-text { background: linear-gradient(90deg, #ea580c, #f59e0b, #ea580c); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: mk-shimmer 8s linear infinite }
.mk-grid-bg { background-image: linear-gradient(to right, rgba(0,0,0,.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,.045) 1px, transparent 1px); background-size: 44px 44px }
@media (prefers-reduced-motion: reduce) {
  .mk-float, .mk-float-slow, .mk-rise, .mk-rise-2, .mk-rise-3, .mk-rise-4, .mk-new-order, .mk-ping, .mk-dash, .mk-shimmer-text { animation: none !important }
}
`;

export function MotionStyles() {
  return <style href="mk-motion" precedence="default">{CSS}</style>;
}
