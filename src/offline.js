export function mountOffline() {
  let registration;
  let failure = false;
  let reloading = false;
  function render() {
    const host = document.getElementById("offlineStatus");
    if (!host) return;
    host.replaceChildren();
    host.setAttribute("role", "status");
    const ready = Boolean(registration?.active);
    host.textContent = failure
      ? "Офлайн-копия недоступна"
      : !navigator.onLine
        ? ready ? "Офлайн · материалы сохранены" : "Офлайн · копия ещё не сохранена"
        : ready ? "Материалы доступны офлайн" : "Сохраняем материалы офлайн…";
    host.title = "Офлайн доступны встроенные материалы, план, карточки, заметки и локальный прогресс. Внешние сайты и облако требуют подключения. Синхронизация возобновится при возвращении сети.";
    if (registration?.waiting) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn";
      button.textContent = "Обновить приложение";
      button.title = "Загрузить сохранённую новую версию. Сначала заверши редактирование текущего поля.";
      button.addEventListener("click", () => {
        reloading = true;
        registration.waiting?.postMessage({ type: "ACTIVATE_UPDATE" });
      });
      host.append(" ", button);
    }
  }
  if (!("serviceWorker" in navigator) || !window.isSecureContext) {
    const host = document.getElementById("offlineStatus");
    if (host) host.textContent = "Офлайн-копия требует HTTPS или localhost";
    return;
  }
  window.addEventListener("online", render);
  window.addEventListener("offline", render);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) location.reload();
    else render();
  });
  render();
  // Relative to the document so a GitHub Pages project subpath remains intact.
  navigator.serviceWorker.register(new URL("./sw.js", document.baseURI), { updateViaCache: "none" })
    .then((result) => {
      registration = result;
      render();
      const watch = (worker) => worker?.addEventListener("statechange", render);
      watch(registration.installing);
      registration.addEventListener("updatefound", () => watch(registration.installing));
      return navigator.serviceWorker.ready;
    })
    .then(render)
    .catch(() => { failure = true; render(); });
}
