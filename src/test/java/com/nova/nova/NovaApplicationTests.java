package com.nova.nova;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.nova.client.ClientRepository;
import com.nova.client.InvoiceRepository;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
@SpringBootTest
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class NovaApplicationTests {

	@Autowired
	private MockMvc mvc;

	@Autowired
	private ClientRepository clients;

	@Autowired
	private InvoiceRepository invoices;

	@Test
	@Order(1)
	void contextLoads() {
	}

	@Test
	@Order(2)
	void clientsApiSupportsSeedDataCrudAndTodaysFollowUps() throws Exception {
		mvc.perform(get("/api/clients"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(4)));
		mvc.perform(get("/api/clients/today"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)));

		String followUp = LocalDate.now().plusDays(3) + "T11:00:00";
		String newClient = """
				{"name":"Test Client","phone":"+91 90000 00000","company":"Test Co",
				"requirement":"A little test","budget":"₹1,000","totalAmount":25000,"paidAmount":5000,"source":"Referral",
				"status":"NEW","followUp":"%s","notes":"Created by API test"}
				""".formatted(followUp);
		mvc.perform(post("/api/clients").contentType(MediaType.APPLICATION_JSON).content(newClient))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.name").value("Test Client"))
				.andExpect(jsonPath("$.pendingAmount").value(20000));

		Long id = clients.findAll().stream()
				.filter(client -> client.getName().equals("Test Client"))
				.findFirst()
				.orElseThrow()
				.getId();
		String completedClient = """
				{"name":"Test Client","phone":"+91 90000 00000","company":"Test Co",
				"requirement":"A little test","budget":"₹1,000","totalAmount":25000,"paidAmount":25000,"source":"Referral",
				"status":"DEAL_DONE","followUp":"%s","notes":"Done"}
				""".formatted(LocalDate.now() + "T11:00:00");
		mvc.perform(put("/api/clients/{id}", id)
						.contentType(MediaType.APPLICATION_JSON).content(completedClient))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("DEAL_DONE"))
				.andExpect(jsonPath("$.pendingAmount").value(0));
		mvc.perform(post("/api/clients").contentType(MediaType.APPLICATION_JSON).content("""
				{"name":"Invalid Payment","phone":"123","totalAmount":100,"paidAmount":101,"status":"NEW"}
				"""))
				.andExpect(status().isBadRequest());
		mvc.perform(get("/api/clients/today"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)));

		mvc.perform(delete("/api/clients/{id}", id))
				.andExpect(status().isNoContent());
		mvc.perform(get("/api/clients"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(4)));
	}

	@Test
	@Order(3)
	void invoicesAreGeneratedWithGstAndAppearInClientHistory() throws Exception {
		Long clientId = clients.findAll().stream()
				.filter(client -> client.getName().equals("Aarav Mehta"))
				.findFirst()
				.orElseThrow()
				.getId();

		mvc.perform(post("/api/clients/{clientId}/invoices", clientId)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"serviceName":"Brand identity","amount":1000,"gstRate":18}
								"""))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.invoiceNumber").value("NEX-001"))
				.andExpect(jsonPath("$.clientName").value("Aarav Mehta"))
				.andExpect(jsonPath("$.gstAmount").value(180))
				.andExpect(jsonPath("$.total").value(1180));

		mvc.perform(get("/api/clients/{clientId}/invoices", clientId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].serviceName").value("Brand identity"));
	}

	@Test
	@Order(4)
	void deleteAllClientsClearsTheClientList() throws Exception {
		mvc.perform(delete("/api/clients"))
				.andExpect(status().isNoContent());
		mvc.perform(get("/api/clients"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(0)));
		org.junit.jupiter.api.Assertions.assertEquals(0, invoices.count());
	}
}
