# Dependency vulnerability scan

Scanned on 18 December 2026 against the [OSV database](https://osv.dev) (`api.osv.dev/v1/querybatch`).

Scope: all **475** packages. That is 91 Maven artifacts (65 shipped in the JAR, the rest test-only) and 384 npm
packages from `package-lock.json`, including transitive dependencies.

## Result

| | Before | After |
|---|---|---|
| npm packages with advisories | 0 | 0 |
| Maven package versions with advisories | 5 | 2 |
| Advisories | 15 (2 Critical, 5 High, 8 Moderate) | 3, all confirmed **not reachable** (below) |

## What was fixed (version pins in `backend/pom.xml`)

| Library | Was (Boot 3.5.16 default) | Now | Advisories cleared |
|---|---|---|---|
| Tomcat (`tomcat.version`) | 10.1.55 | 10.1.63 | ~60 CVEs listed on the [Tomcat 10 security page](https://tomcat.apache.org/security-10.html). Pinned before this scan, so the "Before" column already includes 10.1.63, which OSV reports clean |
| Jackson (`jackson-bom.version`) | 2.21.4 | 2.21.10 | 12 (5 High) |
| Log4j API (`log4j2.version`) | 2.24.3 | 2.25.6 | 1 |

All 12 Jackson advisories need opt-in features this app does not use (`@JsonView`, `@JsonUnwrapped`, `@JsonIdentityInfo`,
`@JsonTypeInfo`, `Duration`/`XMLGregorianCalendar`/`InetAddress`/`Path` fields, `DataInput` parsing), except possibly
GHSA-p6pp-m3f8-5c89 (number-validation ReDoS in jackson-core). Request bodies with numbers carry that one, so the
upgrade was made regardless. After the upgrade, 60,000-character numeric strings are rejected in about 10 ms.

## Remaining: Spring Framework 6.2.19 (fixed only in Spring Framework 7.0.9 / Spring Boot 4.x)

| Advisory | CVE | Severity | Why this app is not exposed |
|---|---|---|---|
| GHSA-549f-4rpc-3rw9 | CVE-2026-59281 | Moderate | Needs server-rendered views using `EscapedErrors`. App returns JSON only; no template engine on the classpath. |
| GHSA-j9f9-w8pj-32f8 | CVE-2026-47890 | Critical | Needs Server-Sent Events with view fragments. App has no `SseEmitter` or SSE endpoints. |
| GHSA-pc63-qcmh-9cmg | CVE-2026-47884 | Critical | Needs `XsltView` plus a `/**` view mapping. App has no views and no XSLT. |

Verified by searching the source for `SseEmitter`, `ServerSentEvent`, `XsltView`, `EscapedErrors`, `ModelAndView`,
`@ModelAttribute` and `@Controller` (no matches), and by checking the dependency list for Thymeleaf, FreeMarker,
Mustache, JSP, JSTL and Xalan (none). These advisories would become relevant only if server-side views were added.
The permanent fix is the Spring Boot 4.1 upgrade.

## All advisories found before fixing

| OSV id | CVE | Package | Severity | Summary | Fixed in |
|---|---|---|---|---|---|
| GHSA-qv9r-c865-cp47 | CVE-2026-49844 | log4j-api | Moderate | Apache Log4j API: Improper encoding of non-finite floating-point values during MapMessage JSON  | 2.25.5, 2.26.1 |
| GHSA-5gvw-p9qm-jgwh | CVE-2026-59889 | jackson-databind | Moderate | jackson-databind: @JsonView bypassed for @JsonUnwrapped container properties on deserialization | 2.21.5, 2.18.9, 2.22.1 |
| GHSA-5jmj-h7xm-6q6v | CVE-2026-54515 | jackson-databind | Moderate | jackson-databind has case-insensitive deserialization bypasses per-property @JsonIgnoreProperti | 3.1.4, 2.18.9, 2.21.5, 2.22.1 |
| GHSA-cxp5-3px4-pw24 | CVE-2026-91777 | jackson-databind | High | jackson-databind quadratic forward-reference completion | 2.21.7, 2.18.11, 2.22.3 |
| GHSA-gx83-3vf8-gh7j | CVE-2026-83557 | jackson-databind | Moderate | jackson-databind: Comparable missing from DefaultBaseTypeLimitingValidator's unsafe base types  | 2.18.10, 2.21.6, 2.22.2 |
| GHSA-mhm7-754m-9p8w | (no CVE) | jackson-databind | Moderate | jackson-databind: `@JsonView` bypass for creator properties with `@JsonTypeInfo(include=As.EXTE | 2.18.9, 2.21.5 |
| GHSA-q4xh-88c3-wmh7 | CVE-2026-68497 | jackson-databind | High | jackson-databind: Duration XMLGregorianCalendar Unbounded Number Parse DoS | 2.18.10, 2.21.6, 2.22.2 |
| GHSA-vvgp-rfg2-7rr6 | CVE-2026-77310 | jackson-databind | Moderate | jackson-databind: Incomplete fix for CVE-2026-54514: eager DNS resolution (SSRF) still present  | 2.18.9, 2.21.5, 2.22.1 |
| GHSA-wjgm-6hv5-3cvf | CVE-2026-19032 | jackson-databind | Moderate | jackson-databind: Path Deserialization Missing Scheme Allowlist for FileSystemProvider Resoluti | 2.18.10, 2.21.6, 2.22.2 |
| GHSA-wv8q-qhhj-9h54 | CVE-2026-91776 | jackson-databind | High | jackson-databind retains every unknown raw type ID | 2.18.11, 2.21.7, 2.22.3 |
| GHSA-7hhh-6rmp-j9qf | CVE-2026-89425 | jackson-core | High | jackson-core: UTF8DataInputJsonParser._reportInvalidToken() missing maxErrorTokenLength limit - | 2.21.7, 2.22.3, 2.18.11 |
| GHSA-p6pp-m3f8-5c89 | CVE-2026-89407 | jackson-core | High | jackson-core: ReDoS: quadratic backtracking in NumberInput.PATTERN_FLOAT via looksLikeValidNumb | 2.18.11, 2.21.7, 2.22.3 |
| GHSA-549f-4rpc-3rw9 | CVE-2026-59281 | spring-web | Moderate | Spring Framework Cross-site Scripting via EscapedErrors | 7.0.9 |
| GHSA-j9f9-w8pj-32f8 | CVE-2026-47890 | spring-webmvc | Critical | Spring Framework Server Sent Event stream corruption while rendering fragments | 7.0.9 |
| GHSA-pc63-qcmh-9cmg | CVE-2026-47884 | spring-webmvc | Critical | Spring Framework Improper Path Limitation in XsltView | 7.0.9 |

Raw advisory data: `osv-scan-before.json`.

## Re-running the scan
```bash
cd backend && mvn -q dependency:list -DoutputFile=deps.txt
# then query https://api.osv.dev/v1/querybatch with each groupId:artifactId + version,
# or install osv-scanner and run: osv-scanner scan source -r ..
```
