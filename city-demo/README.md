# Parallax City Studio

Open `/city-demo/` for the $999 starter package page with the Harbor Home Services demo. Open `/city-demo/?embed=1` for the full studio with the MaidLuxe example. Add `&view=wire` for the architectural view, `&city=harbor` for the booking demo or `&city=apps` for Saint-Martin.

## Explore

- Switch between Realistic and Wireframe at the same point in a story. Select a facade with a pointer or the Enter or Space key to read its sample history. Story follows the current action. Activity lists the event history and the booking demo’s connection values and usage estimates.
- Pause and scrub through the timeline. Replay restarts the scenario. Zoom in, then drag to pan. Reduced motion starts paused and keeps captions and status changes available without moving figures.
- In Realistic view, an arrow beside the sending app and a trail mark a delivery in progress. A green check marks receipt at the destination. For Gusto the check confirms a simulated handoff only. Passersby, bicycles and fountain water follow the same playback clock without adding events. Connect hides them while you pick endpoints.
- To request reduced motion for an embed, add `&motion=reduce` to `/city-demo/?embed=1`. The device setting also works automatically.
- MaidLuxe shows ten fictional employees at Jobber, an n8n schedule, dashboard retrieval, office review and an on-foot delivery to Gusto. The booking story includes a normal inquiry, a retryable calendar failure and a choice to approve or decline an exception.
- Saint-Martin plays five editable sample routes from a renovation inquiry to a project schedule. Open Connect to replay one route at a time. This example illustrates a possible business process. It makes no claims about native app compatibility.

## Create

Choose New city to start empty or copy a city. Adding to a built-in example opens a copy. A square fits eight buildings. Add a name, role and architectural style, with an optional local PNG, JPEG or WebP logo up to 2 MB. Choose an earlier building as the source for a digital or manual handoff. Transfers from Gusto are manual. Use City options to duplicate a city, rename a draft or edit an added building.

Choose **Add building** to pick a sample app or create a custom building. The app supplies an editable name, role, architectural style and optional local sign. HighLevel defaults to a glass tower. Two branches of the same company can use distinct building names. Gusto keeps its manual-only rule when renamed.

Drafts and images live only in page memory. Reloading or closing the tab clears them. All scenes use sample data. Nothing here reads the private viewer, invokes provider workflows, submits payroll, sends messages or bills usage.

## Connect buildings

Choose **Connect** next to the two view buttons, or select a facade and choose **Connect from here**. Click a starting building and a destination, use Enter or Space on a focused building, or use the From and To lists. The arrow between the lists reverses the route. Switching views keeps the current selection and description.

Choose Pigeon for digital delivery or Courier for a handoff on foot. Gusto requires a courier in both directions. Describe the sample delivery and choose **Add route & preview**. The first route on a built-in city creates a draft copy. Repeated deliveries can share endpoints when the description or method differs.

**Routes** returns to the editor. Under **My routes**, play a single delivery, edit it, or confirm its removal. **Back to story** returns to the original timeline, including any pending decision. Custom routes run in order after the existing successful story and added buildings. Previewing one route uses its own clock and activity history. Duplicating a city copies its routes independently.

## Development

Run `npm run dev` and `npm test` at the repository root with Node.js 22. The public allowlist in `scripts/build.mjs` is rebuilt on server startup.

- `studio-story.js` adapts the synthetic booking engine and payroll clock. `studio-routes.js` appends chapters for added companies after a successful sample flow.
- `studio-scene.js` and `studio-wire.js` draw the two views. `studio-geometry.js` maps paths to entrances and windows. `studio-actors.js` positions figures and limbs from the same timeline.
- `studio-fountain.js` draws the two fountain cascades over the square. `studio-street.js` supplies the ambient walking and cycling figures independently of the workflow cast.
- `studio-editor.js` manages draft forms. `studio.js` coordinates the view, playback, inspector and input.
- `studio-apps.js` lists display presets and the Saint-Martin routes. The build copies the listed logo assets. `studio-tower.js` draws the same tower and landing ledges in both views. `studio-layers.js` places shadows, foreground objects and sunset lighting in the square.
- `city.js` remains in use by the separate private viewer.
