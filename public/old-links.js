(function () {
  var q = new URLSearchParams(location.search);
  if (['unit', 'theme', 'time', 'spot', 'debug'].some(function (k) { return q.has(k); })) location.replace('/walk' + location.search);
  else if (q.has('info')) location.replace('/#visit');
})();
