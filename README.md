# Garage Agent

**Failed your NCT?** Take a photo of the report and see what each fault means, which ones you could fix yourself, when your retest is due, and a message ready to send to garages.

- The photo is read on the phone. It isn't uploaded or saved.
- No sign-up, no adverts, no tracking, no plug-in device.
- It explains the report. It doesn't diagnose the car.

## Files
- `index.html`, `style.css`, `app.js`: the page
- `helper.js`: the fixed answers behind the question buttons
- `ai/`: the AI service (Cloudflare Workers AI) and the safety rules around it. `ai/rules.js` runs on the page and the service
- `sheet.js`: reads the words on a real NCT report (item, reason, location, result) and failed test readings
- `core.js`: reads the report text, works out dates, writes the message
- `data/items.js`: the 116 NCT items in our own words, numbered as in S.I. No. 4 of 2023
- `data/codes-*.json`: fault codes, built from OBDex (CC0) with `tools/build-codes.py`
- `vendor/ocr/`: Tesseract.js (Apache-2.0) and its English data, served from this site
- `worker.js`: Smartcar sign-in, switched off and not used by the page

## Try it
`python3 -m http.server` then open http://localhost:8000. Tests: `node --test`

Independent. Not affiliated with or endorsed by NCTS, Applus or the RSA. Built by Project-Gifted1™
