# Changesets

Every pull request that changes a published package adds a changeset: run `pnpm changeset`, pick the packages, pick the bump, and write one or two plain sentences about what changed for someone using the package. The release workflow turns the pending changesets into a version pull request and, once that is merged, publishes to GitHub Packages.
