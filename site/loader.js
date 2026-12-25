(function() {
  var REPO = 'AwesomeYelim/portfolio';
  var CDN = 'https://cdn.jsdelivr.net/gh/' + REPO + '@master/';
  // js 는 master 의 최신 커밋 주소에서 받는다. 커밋마다 주소가 달라서 브라우저에 남은 예전 파일이 쓰이지 않는다.
  // 최신 커밋을 2초 안에 알아내지 못하면 지금처럼 @master 에서 받는다
  var CODE = CDN;
  var FAVICON = 'https://firebasestorage.googleapis.com/v0/b/sunbisites.firebasestorage.app/o/sites%2Fa7af0cc0eca54367bfa5%2Fassets%2Ffavicon.png?alt=media';

  function setFavicon(href) {
    var el = document.querySelector('link[rel~="icon"]') || document.createElement('link');
    el.rel = 'icon'; el.type = 'image/png'; el.href = href;
    if (!el.parentNode) document.head.appendChild(el);
  }

  function loadCSS(href) {
    var el = document.createElement('link');
    el.rel = 'stylesheet'; el.href = href;
    document.head.appendChild(el);
  }

  function loadScript(src, cb) {
    var el = document.createElement('script');
    el.src = src;
    el.onload = cb || function(){};
    el.onerror = function(){ console.error('Failed: ' + src); };
    document.head.appendChild(el);
  }

  function findCode(cb) {
    var done = false;
    function finish() { if (!done) { done = true; cb(); } }
    if (!window.fetch) return finish();
    setTimeout(finish, 2000);
    fetch('https://api.github.com/repos/' + REPO + '/commits/master', { headers: { Accept: 'application/vnd.github.sha' } })
      .then(function(r) { return r.ok ? r.text() : ''; })
      .then(function(sha) {
        if (!done && /^[0-9a-f]{40}$/.test(sha)) CODE = 'https://cdn.jsdelivr.net/gh/' + REPO + '@' + sha + '/';
        finish();
      })
      .catch(finish);
  }

  function patchLoaders() {
    function prefixCDN(url) {
      if (url && !url.startsWith('http') && !url.startsWith('//') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        return CDN + url;
      }
      return url;
    }
    var origTex = THREE.TextureLoader.prototype.load;
    THREE.TextureLoader.prototype.load = function(url, a, b, c) {
      return origTex.call(this, prefixCDN(url), a, b, c);
    };
    var origGLTF = THREE.GLTFLoader.prototype.load;
    THREE.GLTFLoader.prototype.load = function(url, a, b, c) {
      return origGLTF.call(this, prefixCDN(url), a, b, c);
    };
  }

  function init() {
    setFavicon(FAVICON);
    loadCSS('https://fonts.googleapis.com/css2?family=VT323&family=Space+Mono:wght@400;700&family=Silkscreen:wght@400;700&display=swap');
    var waiting = 2;
    function ready() {
      if (--waiting) return;
      loadScript(CODE + 'js/desktop.js', function() {
        loadScript(CODE + 'js/scene.js');
      });
    }
    findCode(ready);
    loadScript('https://unpkg.com/three@0.128.0/build/three.min.js', function() {
      loadScript('https://unpkg.com/three@0.128.0/examples/js/controls/OrbitControls.js', function() {
        loadScript('https://unpkg.com/three@0.128.0/examples/js/loaders/GLTFLoader.js', function() {
          patchLoaders();
          ready();
        });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
