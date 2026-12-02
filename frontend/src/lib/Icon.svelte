<script lang="ts">
  export let name = "cards";
  export let size = 18;
  const paths: Record<string, string> = {
    cards:
      "M8 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17V5a4 4 0 0 1 4-4m6.5 6 3.5 5-3.5 5-3.5-5 3.5-5Z",
    folder:
      "M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v2M3 7h15a2 2 0 0 1 2 2l-2 10H3L1 9a2 2 0 0 1 2-2Z",
    import: "M12 3v12m-4-4 4 4 4-4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
    arrow: "M5 12h14m-5-5 5 5-5 5",
    "chevron-left": "m15 5-7 7 7 7",
    "chevron-right": "m9 5 7 7-7 7",
    "chevron-down": "m6 9 6 6 6-6",
    grid: "M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z",
    "grid-dense":
      "M3 3h4.5v4.5H3ZM9.75 3h4.5v4.5h-4.5ZM16.5 3H21v4.5h-4.5ZM3 9.75h4.5v4.5H3ZM9.75 9.75h4.5v4.5h-4.5ZM16.5 9.75H21v4.5h-4.5ZM3 16.5h4.5V21H3ZM9.75 16.5h4.5V21h-4.5ZM16.5 16.5H21V21h-4.5Z",
    "grid-large": "M3 4h8v16H3ZM13 4h8v16h-8Z",
    check: "m5 12 4 4L19 6",
    moon: "M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z",
    leaf: "M20 3C12 3 4 5 4 12a7 7 0 0 0 7 7c7 0 9-8 9-16ZM3 21 15 9",
    sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
    monitor: "M3 3h18v13H3ZM8 21h8m-4-5v5",
    search: "M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
    close: "m6 6 12 12M6 18 18 6",
    warning: "m12 3 10 18H2L12 3Zm0 6v5m0 3h.01",
    clock: "M12 8v5l3 2m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    upload: "M12 16V3m-4 4 4-4 4 4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
    browser:
      "M3 8h18M6 5h.01M9 5h.01M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z",
    image:
      "m3 17 5-5 4 4 3-3 6 6M8 7h.01M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z",
    sliders:
      "M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M11 16v4",
    sparkles:
      "m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 3v3m1.5-1.5h-3M5 17v3m1.5-1.5h-3",
    save:
      "M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v6h8V3M7 21v-7h10v7",
    more:
      "M5 12h.01M12 12h.01M19 12h.01",
    plus:
      "M12 5v14M5 12h14",
    "file-text":
      "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Zm0 0v6h6M8 13h8M8 17h5",
    refresh:
      "M21 12a9 9 0 1 1-2.64-6.36L21 8m0-5v5h-5",
    "zoom-in":
      "M11 8v6M8 11h6M21 21l-4.35-4.35M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
    star:
      "m12 2.5 2.9 5.9 6.5.95-4.7 4.58 1.1 6.47L12 17.35 6.2 20.4l1.1-6.47-4.7-4.58 6.5-.95L12 2.5Z",
    layers:
      "m12 3 9 4.5-9 4.5-9-4.5L12 3Zm-9 9 9 4.5 9-4.5M3 16.5 12 21l9-4.5",
    swap:
      "M7 16V4m0 0L3 8m4-4 4 4M17 8v12m0 0 4-4m-4 4-4-4",
    edit:
      "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z",
    info:
      "M12 16v-4m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
    sort:
      "M3 6h14M3 12h10M3 18h6M18 9v10m0 0-3-3m3 3 3-3",
    shield:
      "M12 2 4 5v6c0 5.5 3.4 9.8 8 11 4.6-1.2 8-5.5 8-11V5l-8-3Z",
  };
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={name === "star-filled" ? "currentColor" : "none"}
  stroke="currentColor"
  stroke-width={name === "more" ? "2.6" : "1.65"}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={paths[name === "star-filled" ? "star" : name] ?? paths.cards} />
</svg>
