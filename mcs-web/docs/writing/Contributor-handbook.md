## Make your first contribution

**Try a small revision.** Open the [worked proof node](/learning-nodes/learn%3Agroup%3Ainjective-proof). Fix a binary operation with a right identity $e$ and write $L_g(x)=gx$. The claim concerns the map $g\mapsto L_g$. A reader who misses which map is under discussion can come away with a stronger claim than the proof establishes.

1. [Open the contribution desk with this entry selected](/contribute?revise=learn%3Agroup%3Ainjective-proof). Choose **Load original**. Keep the document ID and object references, give the revision a new version, and enter the submission title, public credit, and source location.
2. Suppose a reader asks why evaluating at one point suffices. Write the missing inference in your own words. Equality of the functions gives $L_g(e)=L_h(e)$, and the right identity then yields $g=h$. Use **Reading preview** to check the formula and compare your addition with the original.
3. A reviewer might return a sentence claiming that every individual $L_g$ is injective. That would be injectivity in $x$. A precise revision is “the function determines its parameter through $g=L_g(e)$.” Keep the hypothesis and identify the paragraph you changed.
4. The second step of the [example reading sequence](/community-routes/group-left-multiplication) pins the earlier proof. In the same submission, select that sequence under **Revise published material** and load it. Give the route a new version and choose **Use the selected node’s new version** in step two. Check other reported dependents the same way.
5. Confirm the public credit, sources and permission. Use **Check bundle**. Open **Preview submission**, inspect each file, then choose **Confirm submission**. A successful submission shows its revision number and **Under review**. For practice, stop at **Save draft**.
6. Open the same entry under **My submissions** to read review notes and respond. An item number, ID or field in a diagnostic tells you where to begin the correction. Editing the same submission preserves its earlier reviews.

## Write a public reading node

**Start with a reader's question.** Write a goal you can check at the end, such as recovering a parameter by evaluating at the right identity. State the background, give the exact claim, outline the argument in a sentence and then supply its steps. Use the mathematical name as the title. Put teaching order and audience in the goals or body.

| Material | What to supply | A practical check |
| --- | --- | --- |
| Definition or construction | Object, context, conventions and dependence on choices | Work through a small example and check well-definedness |
| Theorem or proof | Assumptions, quantifiers, conclusion, source and use of each premise | Try removing one condition and record failure, redundancy, dependence or an open question |
| Example or counterexample | Which premises hold and where the desired conclusion succeeds or fails | Verify the remaining premises on the example |
| Method or intuition | The original difficulty, useful situations and limits | Give the reader a second problem and mark which statements have proofs |

**Write in the browser.** At the [contribution desk](/contribute) choose **Reading node → Add material**. Enter an ID, version, title and a goal per line. Use **Add an object to explain** to choose a public object or one in the same submission. Use `$` for a whole object or a registered declaration ID for an anchor. One reading can discuss several objects. A methodological reading may stand on its own. Write Markdown and math in the body and check the reading preview.

**Write in a file.** Download the node template. Keep one top-level `mcs-node` block, put the explanation outside it and replace the placeholders. Select the Markdown and its companion files together. For an existing document, first load the original to fix the baseline, then replace the text in **Edit source** and change the version.

**Use a private note.** Open a draft in the [writing workspace](/library/write/new). Choose **Select text for a contribution**, paste or edit the passage and choose **Use this excerpt**. Add a reading node at the desk. Check for private annotations, attachment references and personal learning records before submitting.

## Register formal objects, relations and bundles

**Search the [object library](/objects) first.** Compare identity, signature, background, version and declaration. The same title can refer to different objects. A public reading can explain an existing object without creating a second mathematical identity.

1. Select an atom, molecule, unit, topic or subdiscipline template. For leaves, scale follows the expanded construction. For modules, check membership and interfaces. Declare the signature, base types, constants and backgrounds, assumptions, transparent definitions and declarations. A contextual expression needs its inherited binding stack.
2. Give declarations stable anchors. Specify the target ID, version, anchor and digest for each reference. Preflight computes a first pin for a newly selected object. For a stale pin, inspect the upstream change before selecting the target again. Include affected revisions in the same bundle.
3. A relation file has a top-level `mcs-relation` block. Supply endpoints, context, conditions, witness and source. Keep every jointly required premise together. Keep alternative introduction contracts separate. Pick the relation that describes the actual use, such as deduction, membership, analogy or a reading prerequisite. Load a similar public relation to examine a complete source example.
4. Add the explanations and routes that go with the object. **Check bundle** validates cross-references against the current public collection plus all files in the submission. A diagnostic about a dependent document can require an additional revision in the same bundle.
5. Mark evidence precisely. `DEF` identifies a definition, `PROOF` an argument, `REF` a locatable reference, `FINITE` a bounded check, `ILLUSTRATION` an example, and `NOT-CLAIMED` a conclusion left open. Record structural checks, Lean replay and human review of the correspondence separately.

**Converting a chapter into MCS.** Fix the edition, page range, formal environment, public baseline and promised reading goals. Track each substantive item to its formal expression, dependencies and reading entry. Identify additions, derivations and corrections. Cover at least two mathematical scales. Preserve binding context, argument positions and order so normalized expressions can be reconstructed. Check coverage, source correspondence, structure, reading promises and proof obligations separately. Report remaining gaps explicitly.

## Contribute a planner route or reading sequence

| Reader's task | Choose | Acceptance check |
| --- | --- | --- |
| Derive goals from a specified background | Planner route | Every stage reaches its goals. Later entries come from the initial background or earlier goals |
| Follow an author's explanation, with optional steps | Reading sequence | Each step resolves to a public reading version and explains the reason for its position |

**Reading example.** In the [left multiplication sequence](/community-routes/group-left-multiplication), start by asking what a function reveals when evaluated at the identity, then read the proof and its scope. To build your own, choose **Reading sequence → Add material** and give it a title, ID and version. Select each reading, explain the step, and mark optional items. Use **Move up** and **Add step** to arrange the sequence. A new reading in the same submission can be selected.

**Planner example.** Try an existing example on the [learning routes page](/plan). Note the starting nodes, goals and event bound. Choose **Planner route** at the desk. Select the nodes recognized by the planner, enter a bound, and explain each stage. If a later stage requires a new assumption, declare it in the initial background or establish it as an earlier goal. Bundle preflight runs the planner. Check missing background first when an unresolved entry appears. Reaching a search limit leaves that run unverified. Computational goals need registered planner identities and actions.

**Use the result.** Download the current JSON to edit it in a file. After publication, open **Learning routes → Contributor learning routes**. A planner route offers **Open stage in planner** and **Load and plan this stage**. A reading sequence offers **Read step**, previous and next controls, and a link to the full public node.

## Review, revise, withdraw and correct

| State | Author | Maintainer |
| --- | --- | --- |
| Draft | Save, reopen, edit, check or withdraw | The queue receives submitted revisions |
| Under review | Inspect the frozen revision or withdraw | Check each file, approve, request changes or decline with reasons |
| Changes requested | Revise under the same submission ID and submit again | Compare the latest two submissions with the review note |
| Approved for release | Follow progress or withdraw before release | Export the approved material and recheck its baseline before merging |
| Verified release | Open the public entries or propose a correction | Verify the manifest after a deployment change and record any rollback |

Open the original record under **My submissions**. Administrators enter **Review mathematics submissions** from [Maintenance](/maintenance). Check credit, public scope, edition and page first, then the assumptions, quantifiers, dependencies, evidence and reader's goal. Name a file and paragraph in a change request. For example, “Step 2 uses associativity. The cited statement only assumes a right identity. Please revise the proof or justify the extra premise.” A revision conflict calls for reopening the current submission before applying your edits.

**Contributing a private relation.** Edit the relation in the [knowledge network](/network), save and check its rules, select the public endpoint excerpts, conditions and source, then preview the contribution. Track it under **Relation contributions and review**. An administrator maps the endpoints or creates candidates, checks expressions and replays evidence in [relation discovery](/authoring), previews the change and confirms publication. Extension packages have their own revision and rollback history.

## Maintain, publish and recover the site

**From approved bundle to public version.** Export the approved JSON from the review page. In a clean candidate checkout, enter `mcs-web` and replace the example file name below with the actual download. The importer rechecks the entire submission against the current source and compares paths, versions and digests.

~~~sh
node scripts/import-contribution.mjs approved.json --check
node scripts/import-contribution.mjs approved.json --apply
node scripts/content-documents.mjs --check
npm run build
npm run check
npm test
~~~

1. Inspect the candidate diff. Public files belong under objects, nodes, relations or routes. Commit the matching attribution manifest under credits together with those files. Open a PR after the checks. If an upstream version moved, return the submission with the exact dependency that needs attention.
2. Export the public candidate from the reviewed workspace. On the isolated preview, test both languages, the mobile contents, formulas, anchors, reading navigation and planner stages. With two test accounts, check ownership and the administrator queue. Use the database and identity configuration for that environment.
3. After production deployment, open the original submission on the production site and choose **Verify production release**. The check compares every ID, path, version, file digest and attribution manifest. A complete match yields public links. Record the source commit, deployment, verification and previous stable version.
4. For repository content, restore a tested deployment or revert the source changes, then verify again. For an extension published through relation discovery, use its versioned rollback. Learning records and authoring records have separate backup coverage. Rehearse restoration in an isolated instance and compare counts and digests before scheduling a production restore.

| Symptom | Check and recovery |
| --- | --- |
| Old page after deployment | Check the production hostname, deployed commit and served file digest. Verify preview and production separately |
| Broken object or reading link | Inspect ID, version, anchor and digest. Include affected nodes, relations and routes in the correction |
| Incorrect mathematical statement | Give the source location, applicable hypotheses and reason for correction. Recheck affected proofs and correspondences |
| Unusable route | Find the first failing stage and inspect background, actions, goals and search bounds. For a reading sequence, inspect the pinned node version |
| Build, database or restore failure | Retain the failing step and redacted logs. Keep the stable version available and verify configuration, migration and content integrity in isolation |

**Prepare the preview.** From the repository root run `node mcs-web/scripts/export-open-source.mjs --out <new-candidate-directory>` and inspect the export report for blocking findings, required files and source provenance. Inside the candidate run `node mcs-web/scripts/prepare-vercel-deployment.mjs`. With the correct project linked and an isolated preview database configured, run `vercel deploy --target preview` and verify the reported environment and URL. Before releasing, reopen the submission and confirm it still shows **Approved for release** and matches the files being merged.

**Rehearse recovery.** Record the instance, deployment commit, backup time and digest. Back up local SQLite authoring data, learner data and extension packages with consistent snapshots when writes are active. The cloud learner backup returns a backup identifier. Back up the PostgreSQL authoring schema `mcs_authoring` and session data at database level too. After restoring into an isolated instance, open a private note, submission history, review note and published route. Check ownership with a second account. After a deployment rollback, identify submissions received in the intervening period and record how they will be handled.

Record the environment actually tested, outstanding checks and the recovery procedure in the handoff.
