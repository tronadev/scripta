import { createContext } from "react";

/**
 * Signals to ModalWrapper that a persistent outer backdrop/card frame is already
 * mounted (e.g., around a React.Suspense boundary), so ModalWrapper renders only
 * its header/body/footer without re-animating or duplicating the backdrop.
 */
export const InsideModalFrameContext = createContext(false);
