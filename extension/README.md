# Tayo Assisted Apply

Unzip the Studio download, open `chrome://extensions`, enable Developer mode and select **Load unpacked**. Choose the folder containing `manifest.json`. To install from source, select this directory.

In Studio, open **Assisted apply extension** and review your name, email, phone and postal address. Use **Copy for Chrome extension**, then paste the details into **Import from Tayo** in the extension. Phone and address can be entered manually, filled by your browser, or imported with separate permission if Google has them. Google import requires the People API and its phone and address scopes on the project's OAuth consent configuration.

Open an employer form, click the extension and select **Fill this form**. Existing field values are preserved. Review the entire application and submit it on the employer site. The optional device checkbox stores contact details in the extension's local storage. Clearing it deletes the saved copy.

The top-level page must be an HTTPS form under Greenhouse, Lever, Workday, Ashby, SmartRecruiters, iCIMS, SuccessFactors or Taleo. Matching uses explicit contact labels, field names and autocomplete annotations. Employer-specific markup and embedded forms can require manual completion. The extension uses temporary access to the active tab. It requires no host permissions or background process.

Run `node --test ../tayo-web/tests/studio.test.mjs` from this directory on Node 24 to check the candidate workflow models.
