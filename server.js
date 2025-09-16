#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import newman from "newman";

const server = new McpServer({
	name: "postman-runner",
	version: "0.2.0",
});

// Tool: runCollection
server.registerTool(
	"runCollection",
	{
		description: "Run a Postman collection using Newman",
		inputSchema: {
			type: "object",
			properties: {
				collection: {
					type: "string",
					description:
						"Either a path to Postman collection JSON file or raw JSON string"
				},
				environment: {
					type: "string",
					description:
						"Optional: Path to Postman environment JSON file or raw JSON string"
				},
				iterationData: {
					type: "string",
					description:
						"Optional: Path to iteration data JSON file or raw JSON string"
				}
			},
			required: ["collection"]
		}
	},
	async ({ collection, environment, iterationData }) => {
		const parseMaybeJson = (input) => {
			if (!input) return undefined;
			try {
				return JSON.parse(input);
			} catch {
				return input; // assume it's a file path
			}
		};

		const coll = parseMaybeJson(collection);
		const env = parseMaybeJson(environment);
		const iter = parseMaybeJson(iterationData);

		return new Promise((resolve, reject) => {
			newman.run(
				{
					collection: coll,
					environment: env,
					iterationData: iter,
					reporters: "json"
				},
				(err, summary) => {
					if (err) {
						reject(new Error("Newman run failed: " + err.message));
					} else {
						resolve({
							content: [
								{
									type: "text",
									text: JSON.stringify(
										{
											stats: summary.run.stats,
											failures: summary.run.failures,
											executions: summary.run.executions.map((e) => ({
												item: e.item.name,
												request: e.request ? e.request.url.toString() : null,
												response: e.response
													? (() => {
														try {
															return e.response.json();
														} catch {
															return e.response.stream.toString();
														}
													})()
													: null,
												code: e.response ? e.response.code : null
											}))
										},
										null,
										2
									)
								}
							]
						});
					}
				}
			);
		});
	}
);

await server.connect(new StdioServerTransport());
