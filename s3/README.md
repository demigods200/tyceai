# LocalStack S3

- Files in the s3/local-tyce-documents/ will copied over to localstack S3 whenever the container is created.
- Scripts in the s3/init will be executed when localstack s3 is initialized
- It will maintain the folder structure while syncing files to localstack S3.

Example:
```
s3/local-tyce-documents/knowledge-base-uploads/... -> local-tyce-documents/knowledge-base-uploads/...
```

## `awscli-local` package
Helpful for local development. Install system-wide:
`brew install awscli-local`

List files in localstack S3:
`awslocal s3 ls s3://local-tyce-documents`
