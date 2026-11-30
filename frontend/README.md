# Frontend

Next.js 16 (App Router), React 19, TypeScript, Apollo Client 4.

## Setup

Copy `.env.example` to `.env.local`. `NEXT_PUBLIC_GRAPHQL_URL` points to the backend GraphQL endpoint
(`http://localhost:4000/graphql` in local development). `NEXT_PUBLIC_STORAGE_URL` is the public URL of the file
storage bucket (`http://localhost:9000/avatars`, MinIO); `next.config.ts` allows it in `images.remotePatterns`, so
avatars render with `next/image`. Restart `next dev` after changing it.

## Scripts

Run from this folder, or from the repo root as `pnpm --filter frontend <script>`. The root has shortcuts for
`dev:frontend`, `build`, `test` and `typecheck`.

| Command                | Description                                              |
| ---------------------- | -------------------------------------------------------- |
| `pnpm dev`             | Start the dev server (port 3000)                         |
| `pnpm build`           | Production build                                         |
| `pnpm start`           | Run the production build                                 |
| `pnpm typecheck`       | Type-check with `tsc --noEmit`                           |
| `pnpm codegen`         | Generate GraphQL types into `src/gql/` (see below)       |
| `pnpm storybook`       | Start Storybook (port 6006)                              |
| `pnpm build-storybook` | Build static Storybook into `storybook-static/`          |
| `pnpm test`            | Run unit tests once (fast, no browser)                   |
| `pnpm test:watch`      | Run unit tests in watch mode                             |
| `pnpm test:storybook`  | Run story tests in headless Chromium                     |
| `pnpm test:coverage`   | Run unit tests with coverage (fails below the threshold) |

Linting and formatting are configured at the repo root (`pnpm lint`, `pnpm format`).

## Tests

`vitest.config.ts` has two projects:

- `unit`: Vitest + React Testing Library in jsdom, files `src/**/*.test.ts(x)`.
- `storybook`: every story is a test, run in headless Chromium; `play` functions with `expect` are the assertions.
  Install the browser once with `pnpm exec playwright install chromium`. Run them with `pnpm test:storybook`;
  CI does not run them (it runs `pnpm test:coverage`, unit only).

Where to write a test:

- `src/features/**`, hooks and `src/shared/lib/**`: unit tests only.
- `src/shared/components/**`: either a `play` function in the component's stories or a unit test, not both for the
  same behaviour. Use a unit test for logic and states, a story test when a real browser matters (focus, Radix
  portals, positioning).

Unit tests:

- Put a test next to the code it covers and name it `<Name>.test.ts(x)`, e.g. `Button.tsx` → `Button.test.tsx`.
- Render with `renderWithProviders` from `@/test/render`: it wraps the UI in `NextIntlClientProvider` (English,
  real `messages/en.json`), `ThemeProvider`, `ToastProvider` and Apollo `MockedProvider`, and returns a `user` from
  `@testing-library/user-event`. Pass GraphQL responses as `mocks` (see `ForgotPasswordForm.test.tsx`). For a hook
  that calls `useTranslations`, use `renderHook(..., { wrapper: IntlProvider })` from the same file.
- Write the expected texts as plain English strings, not `t('...')`: the test then also checks that the key points to
  the text from the spec. Buttons are upper-cased by CSS only, so their accessible name is the text from `en.json`
  (`'Sign in'`, not `'SIGN IN'`).
- `next/navigation` is mocked for every test (`src/test/next-navigation.ts`). Check navigation with
  `expect(mockRouter.push).toHaveBeenCalledWith('/login')`; change the current path with
  `usePathname.mockReturnValue('/register')`. Mocks are reset after each test.
- Global setup is in `src/test/setup.ts`: jest-dom matchers, DOM cleanup, a `matchMedia` stub for jsdom (a `vi.fn`,
  so a test can return `matches: true`), and after each test it resets mocks, `localStorage` and `data-theme`.
- To check that a mutation was sent, pass `result` as a `vi.fn` and assert on it; a plain object only says what to
  answer. A mock is used once; set `maxUsageCount` when a test must see a second request.
- Query elements the way a user finds them: `getByRole`, `getByLabelText`, `getByText`; avoid class names and test ids.

### Coverage

`pnpm test:coverage` runs the `unit` project with coverage, prints a summary and writes
`coverage/index.html` and `coverage/lcov.info` (git-ignored). It counts every file in `src/` except the App Router
files in `src/app/` (thin page and layout wrappers; there are no E2E tests for them yet), generated GraphQL types,
stories, test helpers, fixtures and `.d.ts` files. Files without tests count as 0%.

The run fails when lines, statements, functions or branches drop below 80% (`coverage.thresholds` in
`vitest.config.ts`, the project target).

Story tests are not part of the coverage run, so a component covered only by a `play` function counts as 0% there.
Coverage shows what has not been run at all; it does not prove a behaviour is checked.

## GraphQL types (codegen)

Operations are written with `graphql()` from `@/gql`; their result and variable types are generated by
[GraphQL Code Generator](https://the-guild.dev/graphql/codegen) (`client` preset, config in `codegen.ts`).

- The schema is read from `../backend/schema.gql`, so the backend does not need to be running.
- Run `pnpm codegen` after adding or changing an operation and after the backend schema changes. Until then
  `graphql()` returns `unknown` for that operation and the type-check fails.
- `src/gql/` is generated and committed; do not edit it by hand. Prettier and ESLint skip it.
- Fragments are spread by name (`...AuthUserFields`); codegen adds them to the documents that use them.
- The `Upload` scalar is generated as `File`: pass the `File` from an `<input type="file">` as a variable.

## File uploads

The last Apollo link is `UploadHttpLink` (`apollo-upload-client`) instead of `HttpLink`. Without files it sends the
same requests; when the variables contain a `File`, it sends a
[GraphQL multipart request](https://github.com/jaydenseric/graphql-multipart-request-spec). Every request carries
`apollo-require-preflight: true`, which Apollo Server requires for multipart requests (CSRF protection).

```ts
await uploadAvatar({ variables: { userId, file } }); // file: File
```

Return the entity's `id` and the changed fields from the mutation, so the cache updates every view of it
(`uploadAvatar` → the profile, the Employees table and the sidebar). The avatar flow is in
`src/features/users/components/user-profile/ProfileAvatar.tsx`.

## Authentication

The backend keeps both tokens in httpOnly cookies (see [docs/auth.md](../docs/auth.md)); the frontend never reads
or stores them.

- `src/proxy.ts` (Next.js 16 Proxy, formerly Middleware) redirects by the presence of the `refresh_token` cookie:
  `/login` and `/register` are for signed-out users, `/forgot-password` and `/reset-password` are open to
  everyone, every other page needs a session. It is an optimistic check; the API validates the session.
- Apollo sends cookies with `credentials: 'include'` (the API is on another origin).
- `src/shared/lib/apollo/refresh-link.ts`: on `UNAUTHENTICATED` (except `signIn`) it calls `refresh` once, shared by
  parallel requests, and retries; if the refresh fails it goes to `/login`.
- Auth pages, forms, operations and validation live in `src/features/auth/`. Backend errors are read with
  `parseError` (`src/shared/lib/apollo/graphql-errors.ts`) and shown with our own texts (see
  [Errors](#errors) below): wrong credentials and a taken email go under the field, everything else is a toast.
  Field-level `BAD_USER_INPUT` is caught by the client validation first (`lib/validation.ts` repeats the backend
  rules and limits), so only the verification code and the reset link can fail on the server.

## Internationalization (i18n)

[next-intl](https://next-intl.dev) without i18n routing: the locale is not part of the URL and `src/proxy.ts`
does not deal with it. Nine languages, the list from the Settings spec: English, French, German, Italian, Polish,
Portuguese, Russian, Spanish, Ukrainian.

- **Locales.** `src/i18n/config.ts` lists them (`LOCALES`, in the order of the Settings select) and the default
  (`en`). Adding one = a code in `LOCALES`, its name in `LOCALE_NAMES` and a `messages/<code>.json`, plus the
  backend CV PDF: the code in `Locale` (`../backend/src/common/graphql/locale.enum.ts`) and its texts in
  `CV_PDF_LABELS` (`../backend/src/cvs/cv-pdf/document/cv-pdf.labels.ts`); `cv-pdf.labels.spec.ts` fails
  until both match. The same enum lists the email languages: add the texts to `MAIL_STRINGS` and the plural
  forms to `MINUTE_FORMS` (`../backend/src/mail/mail.translations.ts`), or the backend type-check fails.
- **Language names** in the select are in their own language (`Français`, `Українська`) and do not follow the UI
  language, so someone who switched to a language they cannot read still finds theirs. They live in
  `LOCALE_NAMES`, not in the messages files.
- **Choosing the locale.** The Language select on the Settings page writes the `locale` cookie (one year) and
  calls `router.refresh()`. `src/i18n/request.ts` reads the cookie on every request. Without a valid cookie
  (nothing chosen yet) it takes the browser language from the `Accept-Language` header
  (`src/i18n/negotiate-locale.ts`: ranked by `q`, primary subtag only, `pt-BR` → `pt`), and only when none of the
  browser languages is supported it falls back to `en`. A cookie, not `localStorage`, because the server renders
  the texts. Like the theme, the
  choice belongs to the browser, not to the user (`docs/data-model.md`, decisions).
- **Language of emails.** `createLocaleLink` (`src/shared/lib/apollo/locale-link.ts`) sends the current app
  language (`useLocale()`) as `Accept-Language` with every GraphQL request, replacing the browser's own header.
  The backend writes the verification and password reset emails in that language, so they match the page the user
  sent them from (`../docs/auth.md`, Email language). The Apollo client is made once, so `ApolloWrapper` keeps the
  language in a ref and the link reads it on each request: a language changed in Settings is used at once.
- **Messages** live in `messages/<locale>.json`. `en.json` is the source of every key: `request.ts` merges the
  chosen translation over it (`src/i18n/merge-messages.ts`), so a key missing in a translation shows the English
  text instead of the raw key.
- **Provider.** The root layout mounts `NextIntlClientProvider`; `.storybook/preview.tsx` mounts it with the
  messages imported directly (Storybook has no server). Any component that calls `useTranslations` needs it.
- **Usage.** Server components: `const t = await getTranslations('auth.signIn')`. Client components and
  non-async server components: `const t = useTranslations('auth.signIn')`. Values go in ICU placeholders:
  `t('page', { page: 2 })` for `"Page {page}"`; plurals use `{seconds, plural, one {…} other {…}}`.
- **Typed keys.** `src/i18n/next-intl.d.ts` types the messages from `messages/en.json`, so a missing key fails
  the type-check. Placeholders are **not** checked: `t('hint')` for `"… {maxSize}"` type-checks and renders the
  key name at runtime with a `FORMATTING_ERROR` in the console. Check a new placeholder in the browser or
  Storybook.
- **No hardcoded UI text.** Everything a user sees or a screen reader reads (`aria-label`, titles, toasts)
  goes through a key. Exceptions: ARIA tokens such as `aria-sort="ascending"` (never translated) and
  `app/global-error.tsx`, which replaces the root layout and so has no provider.
- Write texts in normal case: `Button` and the auth tabs upper-case them in CSS.

### Key naming

`namespace.section.key`, all parts in camelCase: `auth.signIn.submit`, `common.pagination.rowsPerPage`.

| Namespace    | What goes there                                                                  |
| ------------ | -------------------------------------------------------------------------------- |
| `common`     | Shared components, one section per component (`common.table`, `common.toast`, …) |
| `errors`     | API errors by `extensions.code`, see [Errors](#errors)                           |
| `validation` | Client-side form validation messages, one section per field (`validation.email`) |
| `auth`, …    | One namespace per feature: a section per form / page, plus `<feature>.errors`    |

Add a namespace together with the first UI that uses it, not in advance. The one exception to camelCase is
`errors.*`: those keys are the backend codes as is (`errors.RATE_LIMITED`).

### Errors

The frontend shows its own text for an API error, chosen by `extensions.code` (and `field` where the form
needs more), never the backend `message` ([conventions](../docs/api/conventions.md#messages)).

- `parseError(error)` returns `{ code, reason, fieldErrors, retryAfter, ids, message }`; `message` is the backend
  text, for logs only. `ids` are the items that blocked a delete (`ENTITY_IN_USE` from `deleteUserSkills`), so
  the page can name them.
- `useErrorMessage()` (`src/shared/lib/apollo/useErrorMessage.ts`) returns a function that turns that result
  into the `errors.<code>` text; no code falls back to `errors.INTERNAL_SERVER_ERROR`. There is no code for a
  network failure (fetch rejects with `TypeError`), a non-GraphQL HTTP response (`ServerError`, e.g. a proxy
  502), a body that is not JSON (`ServerParseError`) or an unknown `extensions.code`. A network failure has no
  text of its own: a failed query opens the No Internet page (`network-error-link`), a mutation shows the
  generic text.
  `RATE_LIMITED` gets the seconds from `retryAfter`.
- The codes come from the backend enum (`backend/src/common/errors/error-code.enum.ts`); the frontend list is
  `ERROR_CODES` in `graphql-errors.ts`, and `ErrorCode` is derived from it. `error-codes.test.ts` next to it
  fails when `ERROR_CODES`, the backend enum and the `errors.*` keys differ, so a code added on the backend
  needs `ERROR_CODES` and a text here in the same PR.
- `parseError` keeps only known codes (`isErrorCode`): an unknown `extensions.code` (Apollo Server's
  `GRAPHQL_VALIDATION_FAILED`, …) becomes no code, and the UI shows the `INTERNAL_SERVER_ERROR` text.
- A form checks the cases it knows better first and takes the text from `<feature>.errors`
  (`auth.errors.emailTaken` for `CONFLICT` on sign-up), then falls back to `errorMessage(appError)`.
- Inside a modal, pass the text to the dialog's `error` prop instead of a toast: the dialog stays open and the
  user can retry (`shared/components/dialog/README.md` → Errors).

```tsx
const errorMessage = useErrorMessage(); // a hook: call it in the component body
// …
catch (error) {
  const appError = parseError(error);
  if (appError.code === 'CONFLICT') setServerErrors({ email: t('errors.emailTaken') });
  else toast.error(errorMessage(appError));
}
```

#### Global error toasts

A failed **mutation** nobody shows locally is shown as an error toast with the same `errors.<code>` text. A failed
query is not a toast: the page shows its error state with Retry (wiki: "Error State… Retry action is available"),
and a network failure opens the No Internet page.

- `createErrorToastLink` (`src/shared/lib/apollo/error-toast-link.ts`) is first in the Apollo chain
  (`apollo-provider.tsx`): errors come back right to left, so it sees the final error, after `refresh-link` has
  refreshed the session and repeated the request. It reports a mutation error unless:
  - the operation is not a mutation;
  - the mutation opted out with `context: NO_ERROR_TOAST` (below);
  - the code is `UNAUTHENTICATED` (`refresh-link` repeats the request or redirects to Sign In).

  Everything else is reported: `BAD_USER_INPUT`, `CONFLICT`, `ENTITY_IN_USE`, `FORBIDDEN`, `NOT_FOUND`,
  `EMAIL_NOT_VERIFIED`, `RATE_LIMITED`, `INTERNAL_SERVER_ERROR`, and a network failure, a non-GraphQL response or
  an unknown code with the generic text. Field errors (wiki: "validation errors are displayed inline") are not
  skipped by code: the form that puts them under its fields opts out with `NO_ERROR_TOAST`, so a mutation without
  its own handling never fails silently.
  The link only reports: the error still reaches the component (`catch`, `useMutation().error`).

- `apiErrors` (`src/shared/lib/apollo/api-errors.ts`) carries errors from Apollo links, which live outside
  React, to React: `report(appError)` / `subscribe(listener)`. It passes the parsed `AppError`, not a text, so
  the translation stays in React.
- `ApiErrorToaster` (same folder), mounted once in `app/layout.tsx` inside `ToastProvider`, subscribes and calls
  `toast.error(errorMessage(error))`. It sits next to `ApolloWrapper`, above `NetworkStatusGate`, so it stays
  mounted while the No Internet page is shown.
- Errors reported before `ApiErrorToaster` subscribes (a query failing during the first render) wait in a queue
  of the last 3 (= toasts on screen) and are shown on subscribe. On the server `report` keeps nothing: the module
  is shared between requests.
- Duplicates are dropped by `ToastProvider`: a toast with the same type, title and text as an open one is not
  added, so the same error twice in a row gives one toast.

**Opting out.** A component that shows the error itself (a form, `FormModal`, `ConfirmDialog`, a logout that
ignores errors) passes `NO_ERROR_TOAST`, otherwise the user gets its message and a toast:

```tsx
import { NO_ERROR_TOAST } from '@/shared/lib/apollo/error-toast-link';

const [save] = useMutation(CREATE_DEPARTMENT, { context: NO_ERROR_TOAST });
```

- `skipErrorToast` is typed on Apollo's `DefaultContext`, but the context also takes any other key, so a typo is
  not a type error: use the constant.
- `errorPolicy` does not help: links see the errors before it is applied.
- All auth mutations (`features/auth`) opt out: every form there shows its own errors.

### Validation

Validators in `src/features/auth/lib/validation.ts` take the `validation` translator and return the text:
`validateEmail(value, t)`. `useFormFields` calls `useTranslations('validation')` once and passes it as the
second argument of `validate`, so forms don't need their own hook:

```tsx
useFormFields({ email: '' }, ({ email }, tValidation) => ({
  email: validateEmail(email, tValidation),
}));
```

## System pages

Not Found, No Internet and Device Error share one layout, `shared/components/error-state/ErrorState`
(Figma "ERROR PAGE": monitor illustration, h4 title, body1 text, optional 220px button).
The code is in `src/features/system-pages`.

| Page         | When it shows                                                               | Button                                                    |
| ------------ | --------------------------------------------------------------------------- | --------------------------------------------------------- |
| Not Found    | unknown URL or `notFound()` (`app/not-found.tsx`)                           | GO BACK: `router.back()`, or `/` when there is no history |
| No Internet  | browser offline, or a **query** failed to reach the backend (`fetch` threw) | RETRY: `client.refetchObservableQueries()`                |
| No Internet  | a page crashed while rendering (`app/error.tsx`, `app/global-error.tsx`)    | RETRY: `reset()`                                          |
| Device Error | viewport < 768px, also after a resize                                       | none                                                      |

- Not Found is for a URL the app has no page for, including a CV or employee id that is not a UUID
  (`cvs/[cvId]/layout.tsx`, `users/[userId]/layout.tsx`). A valid id the backend answers with
  `NOT_FOUND` is not a 404: the tabs show an inline state under the tab bar and the breadcrumbs keep
  only the section (`CVs` / `Employees`).

  | Pages                                    | State                | Component                                |
  | ---------------------------------------- | -------------------- | ---------------------------------------- |
  | CV Details, Skills, Projects, Preview    | "CV not found"       | `features/cvs/components/CvNotFound`     |
  | Employee Profile, Skills, Languages, CVs | "Employee not found" | `features/users/components/UserNotFound` |

  "CV not found" is the wiki CV Details "Not Found State"; the employee pages follow it (the wiki
  lists "User not found" among the profile errors, the UI calls users employees).

- `DeviceGuard` and `NetworkStatusGate` wrap the app in the root layout.
- Device Error: CSS media query picks what the first paint shows; after hydration `useMediaQuery`
  unmounts the app on narrow screens.
- No Internet: `network-error-link` sets the flag in `shared/lib/network/network-status`. The app is
  hidden, not unmounted, so form values survive and the failed queries are refetched on RETRY. The page sits
  above everything (`--z-offline`, toasts included); an open dialog is portaled out of the hidden app, so it
  closes itself (`shared/components/dialog/README.md` → Offline) instead of staying on top with the focus.
  Failed mutations don't open the page: forms show their own "Something went wrong" message.

## Structure

```
messages/       # translations, one JSON per locale
src/app/        # App Router: (auth) pages, (main) app pages, layouts
src/features/   # feature code, one folder per feature (auth, users, cvs, skills, …): api, components, hooks, lib
src/i18n/       # next-intl: locales, request config, typed message keys
src/shared/     # shared components, hooks, theme, Apollo setup
src/test/       # unit test setup and renderWithProviders
src/gql/        # generated GraphQL types (pnpm codegen)
src/proxy.ts    # route guard
```

Path alias: `@/*` → `src/*`.
