-- D1 dashboard. Run each query separately.
SELECT day,event,source,hits FROM counters ORDER BY day DESC,event,source LIMIT 100;
SELECT type,source,count(*) AS requests FROM leads GROUP BY type,source;
SELECT date(created,'unixepoch') AS day,product,source,count(*) AS payments,sum(amount)/100.0 AS gross_usd
FROM orders WHERE state='paid' AND mode='live' GROUP BY 1,2,3 ORDER BY 1 DESC;
SELECT reference,product,state,datetime(created,'unixepoch') AS started
FROM orders WHERE state='pending' AND created<unixepoch()-3600 ORDER BY created DESC LIMIT 25;
SELECT kind,item,attempts,datetime(created,'unixepoch') AS queued FROM mail WHERE sent IS NULL ORDER BY created LIMIT 50;
