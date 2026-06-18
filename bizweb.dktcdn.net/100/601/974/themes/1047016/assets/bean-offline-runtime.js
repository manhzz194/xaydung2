(function () {
  'use strict';

  var emptyCart = {
    token: '',
    item_count: 0,
    total_price: 0,
    total_weight: 0,
    items: [],
    original_total_price: 0,
    cart_level_discount_applications: []
  };

  function isOfflineBlockedUrl(url) {
    url = String(url || '');
    return /\/api\/v1\/(page-views|product-actions)/.test(url) ||
      /\/cdn-cgi\/rum/i.test(url) ||
      /(^|\/)cart(?:\.json|\.js|\/|$)/i.test(url) ||
      /newproductreviews\.sapoapps\.vn/i.test(url) ||
      /productreviews\.min\.js/i.test(url);
  }

  function installFetchPatch() {
    if (!window.fetch || window.__beanOfflineFetchPatched) return;
    window.__beanOfflineFetchPatched = true;
    var originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : input && input.url;
      if (isOfflineBlockedUrl(url)) {
        var body = /cart/i.test(String(url || '')) ? JSON.stringify(emptyCart) : '{}';
        return Promise.resolve(new Response(body, {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        }));
      }
      return originalFetch(input, init);
    };
  }

  function installJqueryPatch() {
    var $ = window.jQuery || window.$;
    if (!$ || $.__beanOfflinePatched) return false;
    $.__beanOfflinePatched = true;

    var originalAjax = $.ajax;
    $.ajax = function (url, options) {
      var settings = typeof url === 'object' ? url : (options || {});
      var requestUrl = typeof url === 'string' ? url : settings.url;
      if (isOfflineBlockedUrl(requestUrl)) {
        var deferred = $.Deferred ? $.Deferred() : null;
        window.setTimeout(function () {
          if (typeof settings.success === 'function') {
            settings.success(emptyCart, 'success', { status: 200, responseJSON: emptyCart, responseText: JSON.stringify(emptyCart) });
          }
          if (typeof settings.complete === 'function') {
            settings.complete({ status: 200, responseJSON: emptyCart, responseText: JSON.stringify(emptyCart) }, 'success');
          }
          if (deferred) deferred.resolve(emptyCart, 'success', { status: 200, responseJSON: emptyCart });
        }, 0);
        return deferred ? deferred.promise() : { done: function (cb) { cb && cb(emptyCart); return this; }, fail: function () { return this; } };
      }
      return originalAjax.apply(this, arguments);
    };

    var originalGetJSON = $.getJSON;
    $.getJSON = function (url, data, success) {
      if (isOfflineBlockedUrl(url)) {
        if (typeof data === 'function') success = data;
        window.setTimeout(function () {
          if (typeof success === 'function') success(emptyCart, 'success', { status: 200, responseJSON: emptyCart });
        }, 0);
        var deferred = $.Deferred ? $.Deferred() : null;
        if (deferred) {
          window.setTimeout(function () { deferred.resolve(emptyCart, 'success', { status: 200, responseJSON: emptyCart }); }, 0);
          return deferred.promise();
        }
        return { done: function (cb) { cb && cb(emptyCart); return this; }, fail: function () { return this; } };
      }
      return originalGetJSON.apply(this, arguments);
    };
    return true;
  }

  function patchBizwebCart() {
    window.Bizweb = window.Bizweb || {};
    window.Bizweb.getCart = function (callback) {
      if (typeof callback === 'function') callback(emptyCart);
    };
    window.Bizweb.addItem = window.Bizweb.addItem || function (_id, _qty, callback) {
      if (typeof callback === 'function') callback(emptyCart);
    };
    window.Bizweb.addItemFromForm = window.Bizweb.addItemFromForm || function (_form, callback) {
      if (typeof callback === 'function') callback(emptyCart);
    };
    window.Bizweb.changeItem = window.Bizweb.removeItem = window.Bizweb.clear = window.Bizweb.updateCartFromForm = function (_a, _b, callback) {
      var cb = typeof _a === 'function' ? _a : (typeof _b === 'function' ? _b : callback);
      if (typeof cb === 'function') cb(emptyCart);
    };
    window.Bizweb.getCartShippingRatesForDestination = function (_dest, callback) {
      if (typeof callback === 'function') callback([], _dest);
    };
  }

  function blockRumBeacon() {
    if (navigator.sendBeacon && !navigator.__beanOfflineBeaconPatched) {
      navigator.__beanOfflineBeaconPatched = true;
      var original = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = function (url, data) {
        if (isOfflineBlockedUrl(url)) return true;
        return original(url, data);
      };
    }
  }

  window.__BeanOffline = { emptyCart: emptyCart, patchBizwebCart: patchBizwebCart };
  installFetchPatch();
  blockRumBeacon();
  patchBizwebCart();
  if (!installJqueryPatch()) {
    var tries = 0;
    var timer = window.setInterval(function () {
      tries += 1;
      if (installJqueryPatch() || tries > 40) window.clearInterval(timer);
    }, 50);
  }
  window.setInterval(patchBizwebCart, 250);
}());
