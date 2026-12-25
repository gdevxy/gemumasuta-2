package ch.gdevxy.gemumasuta.play;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

/** Stands in for the access rules of {@code identity}, which this module test does not start. */
@TestConfiguration(proxyBeanMethods = false)
class OpenTable {

	@Bean
	SecurityFilterChain access(HttpSecurity http) {
		return http.authorizeHttpRequests(requests -> requests.requestMatchers("/api/table/**").permitAll().anyRequest().authenticated()).build();
	}
}
