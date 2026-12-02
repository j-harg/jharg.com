// Gridline's bundle is a classic script that reads React from window.React when it runs.
// This module must be evaluated before it (see ./index.ts).
import React from "react";
import * as ReactDOM from "react-dom";

declare global {
  interface Window {
    React: typeof React;
    ReactDOM: typeof ReactDOM;
  }
}

window.React = React;
window.ReactDOM = ReactDOM;
