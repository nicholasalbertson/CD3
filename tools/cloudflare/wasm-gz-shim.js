// Cloudflare Pages caps every file at 25 MiB and Godot's index.wasm is ~40 MB,
// so the Pages build (tools/cloudflare/build.sh) ships it as index.wasm.gz.
// This shim answers Godot's fetch("index.wasm") by fetching the .gz copy and
// unzipping it in the browser (DecompressionStream: iOS Safari 16.4+).
(function () {
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (/(^|\/)index\.wasm(\?|$)/.test(url) && typeof DecompressionStream === "function") {
      return realFetch(url.replace("index.wasm", "index.wasm.gz"), init).then(function (res) {
        if (!res.ok || !res.body) return res;
        var body = res.body.pipeThrough(new DecompressionStream("gzip"));
        return new Response(body, { status: 200, headers: { "Content-Type": "application/wasm" } });
      });
    }
    return realFetch(input, init);
  };
})();
