import autocannon from 'autocannon';

const url = process.env.LOAD_TEST_URL || 'http://localhost:5000/health';

const run = async () => {
  console.log(`Running autocannon load test against ${url}...`);
  const result = await autocannon({
    url,
    connections: 25,
    duration: 10
  });
  console.log(autocannon.printResult(result));
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
