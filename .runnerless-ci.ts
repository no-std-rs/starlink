import {
  badge, BadgeSize, BadgeSource, checks, Delivery, jobs, operation,
  packages, RegistryPublishRequest, release, repo, workflow,
} from "runnerless/v1";

const CRATES = ["starlink-core", "starlink-proto", "starlink-cli"];

const program = workflow()
  .titlePolicy()
  .use(badge("badge", BadgeSize.Medium, BadgeSource.SlowestJob))
  .use(release.please())
  .on("crate-publishing", ["workflow_run", "runnerless_completion"], publishCrates);

export function configure(): void { program.configure(); }
export function run(): void { program.run(); }

function publishCrates(d: Delivery): void {
  if (d.isCompletion()) {
    for (let i = 0; i < CRATES.length; i++) {
      const job = jobs.find("publish-" + CRATES[i]);
      if (job.found) checks.report("crates-" + CRATES[i], job.succeeded(), "crates.io publication: " + job.describe());
    }
    return;
  }
  if (!d.workflowRunSucceeded(".github/workflows/publish-release.yml")) return;
  const version = repo.readText("version.txt", "head").trim();
  const tag = "v" + version;
  if (!packages.releasePublished(tag, version)) return;
  const core = packages.crates(
    operation("publish-starlink-core"),
    new RegistryPublishRequest(tag, version).add("starlink-core", "starlink-core-" + version + ".cargo-upload"),
  );
  const proto = packages.crates(
    operation("publish-starlink-proto").after(core),
    new RegistryPublishRequest(tag, version).add("starlink-proto", "starlink-proto-" + version + ".cargo-upload"),
  );
  packages.crates(
    operation("publish-starlink-cli").after(proto),
    new RegistryPublishRequest(tag, version).add("starlink-cli", "starlink-cli-" + version + ".cargo-upload"),
  );
}
